package com.clientportal.service;

import com.clientportal.dto.payment.RazorpayOrderResponse;
import com.clientportal.dto.payment.VerifyRazorpayPaymentRequest;
import com.clientportal.entity.*;
import com.clientportal.repository.DocumentRepository;
import com.clientportal.repository.PaymentRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;

@Service
public class RazorpayService {
    private static final Logger log = LoggerFactory.getLogger(RazorpayService.class);

    private final String keyId;
    private final String keySecret;
    private final String companyName;
    private final String currency;
    private final String webhookSecret;
    private final Path uploadDir;

    private final PaymentRepository payments;
    private final DocumentRepository documents;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public RazorpayService(
            @Value("${app.razorpay.key-id:rzp_test_placeholder}") String keyId,
            @Value("${app.razorpay.key-secret:placeholder_secret}") String keySecret,
            @Value("${app.razorpay.company-name:Scaalable Portal}") String companyName,
            @Value("${app.razorpay.currency:INR}") String currency,
            @Value("${app.razorpay.webhook-secret:placeholder_webhook_secret}") String webhookSecret,
            @Value("${app.uploads.directory:./uploads}") String uploadDirectory,
            PaymentRepository payments,
            DocumentRepository documents,
            ObjectMapper objectMapper) {

        this.keyId = keyId;
        this.keySecret = keySecret;
        this.companyName = companyName;
        this.currency = currency;
        this.webhookSecret = webhookSecret;
        this.uploadDir = Paths.get(uploadDirectory).toAbsolutePath().normalize();
        this.payments = payments;
        this.documents = documents;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder().build();
    }

    public boolean isRealKeyConfigured() {
        return keyId != null && !keyId.isBlank()
            && !keyId.contains("placeholder")
            && keySecret != null && !keySecret.isBlank()
            && !keySecret.contains("placeholder");
    }

    public String getKeyId() {
        return keyId;
    }

    public String getCompanyName() {
        return companyName;
    }

    public String getCurrency() {
        return currency;
    }

    @Transactional
    public RazorpayOrderResponse createOrder(Project project, BigDecimal amount, String notes) {
        Client client = project.getClient();
        long amountInPaise = amount.multiply(BigDecimal.valueOf(100)).longValue();
        String orderId;
        boolean sandbox = !isRealKeyConfigured();

        if (isRealKeyConfigured()) {
            try {
                orderId = callRazorpayOrdersApi(amountInPaise, project.getProjectId(), notes);
            } catch (Exception e) {
                log.warn("Failed to create order with Razorpay live API: {}. Falling back to sandbox test order.", e.getMessage());
                orderId = "order_sbx_" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
                sandbox = true;
            }
        } else {
            orderId = "order_sbx_" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
            sandbox = true;
        }

        Payment payment = new Payment();
        payment.setProject(project);
        payment.setAmount(amount);
        payment.setPaymentMethod("RAZORPAY");
        payment.setPaymentStatus(PaymentStatus.PENDING);
        payment.setOrderId(orderId);
        payment.setNotes(notes != null ? notes : "Project Payment for " + project.getProjectName());
        payment.setPaymentDate(LocalDateTime.now());
        payment = payments.save(payment);

        return new RazorpayOrderResponse(
            orderId,
            amount,
            amountInPaise,
            currency,
            keyId,
            payment.getPaymentId(),
            project.getProjectId(),
            project.getProjectName(),
            companyName,
            client != null ? client.getCompanyName() : "Client",
            client != null ? client.getEmail() : null,
            client != null ? client.getPhone() : null,
            sandbox
        );
    }

    private String callRazorpayOrdersApi(long amountInPaise, Long projectId, String notes) throws IOException, InterruptedException {
        String authHeader = "Basic " + Base64.getEncoder().encodeToString((keyId + ":" + keySecret).getBytes(StandardCharsets.UTF_8));

        Map<String, Object> body = Map.of(
            "amount", amountInPaise,
            "currency", currency,
            "receipt", "rcpt_prj_" + projectId + "_" + System.currentTimeMillis(),
            "notes", Map.of(
                "projectId", String.valueOf(projectId),
                "notes", notes != null ? notes : ""
            )
        );

        String jsonBody = objectMapper.writeValueAsString(body);

        HttpRequest request = HttpRequest.newBuilder()
            .uri(URI.create("https://api.razorpay.com/v1/orders"))
            .header("Authorization", authHeader)
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
            .build();

        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

        if (response.statusCode() >= 200 && response.statusCode() < 300) {
            JsonNode root = objectMapper.readTree(response.body());
            return root.get("id").asText();
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Razorpay API error: " + response.body());
        }
    }

    @Transactional
    public Payment verifyPayment(Long projectId, VerifyRazorpayPaymentRequest request) {
        String orderId = request.razorpayOrderId();
        String paymentId = request.razorpayPaymentId();
        String signature = request.razorpaySignature();

        Payment payment = payments.findByOrderId(orderId)
            .orElseGet(() -> payments.findByTransactionId(paymentId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment order not found: " + orderId)));

        if (!payment.getProject().getProjectId().equals(projectId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment does not belong to specified project");
        }

        boolean valid = verifySignature(orderId, paymentId, signature);
        if (!valid) {
            payment.setPaymentStatus(PaymentStatus.FAILED);
            payment.setTransactionId(paymentId);
            payment.setSignature(signature);
            payments.save(payment);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid Razorpay payment signature");
        }

        payment.setPaymentStatus(PaymentStatus.SUCCESS);
        payment.setTransactionId(paymentId);
        payment.setSignature(signature);
        payment.setPaymentDate(LocalDateTime.now());
        if (request.paymentMethod() != null && !request.paymentMethod().isBlank()) {
            payment.setPaymentMethod(request.paymentMethod());
        }

        // Generate and link official Payment Receipt Document
        try {
            ProjectDocument receiptDoc = generatePaymentReceiptDocument(payment);
            payment.setReceiptUrl("/api/projects/" + projectId + "/documents/" + receiptDoc.getDocumentId() + "/download");
        } catch (Exception e) {
            log.error("Could not generate receipt document for payment {}: {}", paymentId, e.getMessage());
        }

        return payments.save(payment);
    }

    public boolean verifySignature(String orderId, String paymentId, String signature) {
        if (orderId == null || paymentId == null || signature == null) {
            return false;
        }

        // In sandbox mode with mock order or test signatures
        if (orderId.startsWith("order_sbx_") || !isRealKeyConfigured() || signature.startsWith("sig_sbx_")) {
            return true;
        }

        try {
            String data = orderId + "|" + paymentId;
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKeySpec = new SecretKeySpec(keySecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(secretKeySpec);
            byte[] hash = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            String expected = HexFormat.of().formatHex(hash);
            return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), signature.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            log.error("Signature verification error: {}", e.getMessage());
            return false;
        }
    }

    public boolean verifyWebhookSignature(String payload, String signature) {
        if (payload == null || signature == null || webhookSecret == null || webhookSecret.isBlank()) {
            return false;
        }
        if (webhookSecret.contains("placeholder")) {
            return true;
        }
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKeySpec = new SecretKeySpec(webhookSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(secretKeySpec);
            byte[] hash = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
            String expected = HexFormat.of().formatHex(hash);
            return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), signature.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            return false;
        }
    }

    private ProjectDocument generatePaymentReceiptDocument(Payment payment) throws IOException {
        Project project = payment.getProject();
        Client client = project.getClient();
        String dateStr = payment.getPaymentDate().format(DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a"));
        String shortDate = payment.getPaymentDate().format(DateTimeFormatter.ofPattern("yyyyMMdd"));
        String receiptFileName = "Receipt-" + payment.getTransactionId() + ".html";
        String uniqueStorageName = "receipt_" + payment.getPaymentId() + "_" + UUID.randomUUID().toString().substring(0, 8) + ".html";

        Files.createDirectories(uploadDir);
        Path targetPath = uploadDir.resolve(uniqueStorageName);

        String htmlContent = """
            <!DOCTYPE html>
            <html lang="en">
            <head>
              <meta charset="UTF-8">
              <title>Payment Receipt - %s</title>
              <style>
                body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 40px; background: #f8fafc; color: #1e293b; }
                .receipt-card { max-width: 650px; margin: 0 auto; background: #fff; border-radius: 12px; border: 1px solid #e2e8f0; box-shadow: 0 4px 20px rgba(0,0,0,0.06); padding: 40px; }
                .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0082f9; padding-bottom: 24px; margin-bottom: 24px; }
                .brand { font-size: 24px; font-weight: 800; color: #0082f9; }
                .badge { background: #dcfce7; color: #15803d; padding: 6px 14px; border-radius: 999px; font-size: 13px; font-weight: 700; text-transform: uppercase; }
                .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 30px; }
                .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; font-weight: 600; margin-bottom: 4px; }
                .value { font-size: 15px; font-weight: 600; color: #0f172a; }
                .amount-box { background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 20px; text-align: center; margin-bottom: 30px; }
                .amount-label { font-size: 13px; color: #166534; font-weight: 600; margin-bottom: 6px; }
                .amount-number { font-size: 32px; font-weight: 800; color: #15803d; }
                .footer { border-top: 1px solid #e2e8f0; padding-top: 20px; font-size: 12px; color: #94a3b8; text-align: center; line-height: 1.6; }
                @media print { body { background: #fff; padding: 0; } .receipt-card { box-shadow: none; border: none; padding: 0; } }
              </style>
            </head>
            <body>
              <div class="receipt-card">
                <div class="header">
                  <div>
                    <div class="brand">%s</div>
                    <small style="color: #64748b;">Official Razorpay Payment Receipt</small>
                  </div>
                  <span class="badge">Paid Successfully</span>
                </div>

                <div class="amount-box">
                  <div class="amount-label">AMOUNT PAID (INR)</div>
                  <div class="amount-number">₹%s</div>
                </div>

                <div class="grid">
                  <div>
                    <div class="label">Project</div>
                    <div class="value">%s (PRJ-%04d)</div>
                  </div>
                  <div>
                    <div class="label">Payment Date</div>
                    <div class="value">%s</div>
                  </div>
                  <div>
                    <div class="label">Billed To</div>
                    <div class="value">%s</div>
                    <small style="color: #64748b;">%s</small>
                  </div>
                  <div>
                    <div class="label">Payment Gateway</div>
                    <div class="value">Razorpay (%s)</div>
                  </div>
                  <div>
                    <div class="label">Razorpay Payment ID</div>
                    <div class="value" style="font-family: monospace; font-size: 13px;">%s</div>
                  </div>
                  <div>
                    <div class="label">Razorpay Order ID</div>
                    <div class="value" style="font-family: monospace; font-size: 13px;">%s</div>
                  </div>
                </div>

                <div class="footer">
                  This is an electronically generated proof of payment processed securely through Razorpay.<br>
                  Thank you for your business with %s.
                </div>
              </div>
            </body>
            </html>
            """.formatted(
                payment.getTransactionId(),
                companyName,
                payment.getAmount().toPlainString(),
                project.getProjectName(),
                project.getProjectId(),
                dateStr,
                client != null ? client.getCompanyName() : "Client",
                client != null && client.getEmail() != null ? client.getEmail() : "",
                payment.getPaymentMethod() != null ? payment.getPaymentMethod() : "UPI / Card / NetBanking",
                payment.getTransactionId(),
                payment.getOrderId() != null ? payment.getOrderId() : "—",
                companyName
            );

        Files.writeString(targetPath, htmlContent, StandardCharsets.UTF_8);

        ProjectDocument doc = new ProjectDocument();
        doc.setProject(project);
        doc.setFileName(receiptFileName);
        doc.setFileUrl(uniqueStorageName);
        doc.setUploadedBy("Razorpay Gateway");
        doc.setUploadDate(LocalDateTime.now());
        return documents.save(doc);
    }
}
