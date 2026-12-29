package com.clientportal.service;

import com.clientportal.dto.payment.AbortCashfreePaymentRequest;
import com.clientportal.dto.payment.CashfreeOrderResponse;
import com.clientportal.dto.payment.VerifyCashfreePaymentRequest;
import com.clientportal.entity.*;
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
import java.math.RoundingMode;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
public class CashfreeService {
    private static final Logger log = LoggerFactory.getLogger(CashfreeService.class);

    private final String appId;
    private final String secretKey;
    private final String environment;
    private final String apiVersion;
    private final String companyName;
    private final String currency;

    private final PaymentRepository payments;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public record CashfreeTransactionDetails(
        String cfPaymentId,
        String orderId,
        BigDecimal paymentAmount,
        String paymentCurrency,
        String paymentStatus,
        String paymentMethodLabel,
        String paymentMethodDetail,
        String bankReference,
        String paymentTime,
        boolean verifiedLiveFromGateway
    ) {}

    public CashfreeService(
            @Value("${app.cashfree.app-id:cf_test_placeholder}") String appId,
            @Value("${app.cashfree.secret-key:placeholder_secret}") String secretKey,
            @Value("${app.cashfree.env:sandbox}") String environment,
            @Value("${app.cashfree.api-version:2023-08-01}") String apiVersion,
            @Value("${app.cashfree.company-name:Scaalable Portal}") String companyName,
            @Value("${app.cashfree.currency:INR}") String currency,
            PaymentRepository payments,
            ObjectMapper objectMapper) {

        this.appId = appId;
        this.secretKey = secretKey;
        this.environment = "production".equalsIgnoreCase(environment) ? "production" : "sandbox";
        this.apiVersion = apiVersion != null && !apiVersion.isBlank() ? apiVersion : "2023-08-01";
        this.companyName = companyName;
        this.currency = currency;
        this.payments = payments;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();
    }

    public boolean isRealKeyConfigured() {
        return appId != null && !appId.isBlank()
            && !appId.contains("placeholder")
            && secretKey != null && !secretKey.isBlank()
            && !secretKey.contains("placeholder");
    }

    public String getAppId() {
        return appId;
    }

    public String getEnvironment() {
        return environment;
    }

    public String getCompanyName() {
        return companyName;
    }

    public String getCurrency() {
        return currency;
    }

    private String getCashfreeBaseUrl() {
        return "production".equalsIgnoreCase(environment)
            ? "https://api.cashfree.com/pg"
            : "https://sandbox.cashfree.com/pg";
    }

    @Transactional
    public CashfreeOrderResponse createOrder(Project project, BigDecimal amount, String notes) {
        return createOrder(project, amount, PaymentType.PROJECT, amount, BigDecimal.ZERO, null, notes, null);
    }

    @Transactional
    public CashfreeOrderResponse createOrder(Project project, BigDecimal amount, String notes, String returnUrl) {
        return createOrder(project, amount, PaymentType.PROJECT, amount, BigDecimal.ZERO, null, notes, returnUrl);
    }

    @Transactional
    public CashfreeOrderResponse createOrder(
            Project project,
            BigDecimal amount,
            PaymentType paymentType,
            BigDecimal projectAmount,
            BigDecimal maintenanceAmount,
            String maintenanceMonths,
            String notes,
            String returnUrl) {
        if (project == null || amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Valid project and positive amount are required.");
        }
        Client client = project.getClient();
        long amountInPaise = amount.multiply(BigDecimal.valueOf(100)).longValue();
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 14);
        String orderId;
        String paymentSessionId;
        String cfOrderId;
        boolean sandbox = !isRealKeyConfigured();

        if (isRealKeyConfigured()) {
            try {
                String requestedOrderId = "order_cf_" + (project.getProjectId() != null ? project.getProjectId() : "0") + "_" + suffix;
                JsonNode created = callCashfreeCreateOrderApi(requestedOrderId, amount, project, client, notes, returnUrl);
                orderId = created.path("order_id").asText(requestedOrderId);
                paymentSessionId = created.path("payment_session_id").asText("");
                cfOrderId = created.path("cf_order_id").asText(orderId);
                if (paymentSessionId.isBlank()) {
                    throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Cashfree did not return a payment_session_id");
                }
            } catch (ResponseStatusException rse) {
                throw rse;
            } catch (Exception e) {
                log.error("Failed to create order with Cashfree API ({}): {}", environment, e.getMessage());
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Cashfree gateway error: " + e.getMessage());
            }
        } else {
            orderId = "order_cf_sbx_" + suffix;
            paymentSessionId = "session_sbx_" + suffix;
            cfOrderId = "cf_sbx_" + suffix;
            sandbox = true;
        }

        PaymentType resolvedType = paymentType != null ? paymentType : PaymentType.PROJECT;
        Payment payment = new Payment();
        payment.setProject(project);
        payment.setAmount(amount);
        payment.setPaymentType(resolvedType);
        payment.setProjectAmount(projectAmount != null ? projectAmount : (resolvedType == PaymentType.MAINTENANCE ? BigDecimal.ZERO : amount));
        payment.setMaintenanceAmount(maintenanceAmount != null ? maintenanceAmount : BigDecimal.ZERO);
        payment.setMaintenanceMonths(maintenanceMonths);
        payment.setPaymentMethod("CASHFREE");
        payment.setPaymentStatus(PaymentStatus.PENDING);
        payment.setOrderId(orderId);
        payment.setNotes(notes != null ? notes : "Project Payment for " + project.getProjectName());
        payment.setPaymentDate(LocalDateTime.now());
        payment = payments.save(payment);

        return new CashfreeOrderResponse(
            orderId,
            paymentSessionId,
            cfOrderId,
            amount,
            amountInPaise,
            currency,
            appId,
            environment,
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

    private JsonNode callCashfreeCreateOrderApi(
            String orderId, BigDecimal amount, Project project, Client client, String notes, String returnUrl)
            throws IOException, InterruptedException {

        String customerId = client != null && client.getClientId() != null
            ? "client_" + client.getClientId()
            : "client_guest";
        String customerName = client != null && client.getCompanyName() != null && !client.getCompanyName().isBlank()
            ? client.getCompanyName()
            : "Client";
        String customerEmail = client != null && client.getEmail() != null && !client.getEmail().isBlank()
            ? client.getEmail()
            : "client@scaalable.com";
        String rawPhone = client != null && client.getPhone() != null
            ? client.getPhone().replaceAll("[^0-9]", "")
            : "";
        String customerPhone = rawPhone.length() >= 10
            ? rawPhone.substring(rawPhone.length() - 10)
            : "9999999999";

        Map<String, Object> customerDetails = new LinkedHashMap<>();
        customerDetails.put("customer_id", customerId);
        customerDetails.put("customer_name", customerName);
        customerDetails.put("customer_email", customerEmail);
        customerDetails.put("customer_phone", customerPhone);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("order_id", orderId);
        body.put("order_amount", amount.setScale(2, RoundingMode.HALF_UP));
        body.put("order_currency", currency);
        body.put("customer_details", customerDetails);
        body.put("order_note", notes != null && !notes.isBlank() ? notes : "Payment for " + project.getProjectName());
        if (returnUrl != null && !returnUrl.isBlank()) {
            String trimmedReturn = returnUrl.trim();
            boolean allowedInEnv = !"production".equalsIgnoreCase(environment) || trimmedReturn.startsWith("https://");
            if (allowedInEnv) {
                body.put("order_meta", Map.of("return_url", trimmedReturn));
            }
        }

        String jsonBody = objectMapper.writeValueAsString(body);

        HttpRequest request = HttpRequest.newBuilder()
            .uri(URI.create(getCashfreeBaseUrl() + "/orders"))
            .timeout(Duration.ofSeconds(20))
            .header("x-client-id", appId)
            .header("x-client-secret", secretKey)
            .header("x-api-version", apiVersion)
            .header("Content-Type", "application/json")
            .header("Accept", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
            .build();

        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

        if (response.statusCode() >= 200 && response.statusCode() < 300) {
            return objectMapper.readTree(response.body());
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, extractGatewayError(response.body(), response.statusCode()));
        }
    }

    private String extractGatewayError(String body, int statusCode) {
        try {
            if (body != null && !body.isBlank()) {
                JsonNode errNode = objectMapper.readTree(body);
                String msg = errNode.path("message").asText("");
                if (!msg.isBlank()) {
                    return "Cashfree gateway error (" + statusCode + "): " + msg;
                }
            }
        } catch (Exception ignored) {
        }
        return "Cashfree gateway returned HTTP " + statusCode + ". Please try again.";
    }

    @Transactional
    public Payment verifyPayment(Long projectId, VerifyCashfreePaymentRequest request) {
        String orderId = request.orderId();
        String clientPaymentId = request.paymentId();
        String signature = request.signature();

        Payment payment = payments.findByOrderIdForUpdate(orderId)
            .orElseGet(() -> payments.findByOrderId(orderId)
                .orElseGet(() -> clientPaymentId != null && !clientPaymentId.isBlank()
                    ? payments.findByTransactionId(clientPaymentId).orElse(null)
                    : null));

        if (payment == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment order not found: " + orderId);
        }

        if (!payment.getProject().getProjectId().equals(projectId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment does not belong to specified project");
        }

        // Idempotent guard if webhook already verified it
        if (payment.getPaymentStatus() == PaymentStatus.SUCCESS && payment.getTransactionId() != null) {
            return payment;
        }

        String resolvedPaymentId = clientPaymentId;
        String resolvedMethod = request.paymentMethod();
        boolean isSimulatedOrder = orderId.startsWith("order_cf_sbx_") || !isRealKeyConfigured();

        if (!isSimulatedOrder) {
            JsonNode verifiedPayment = fetchSuccessfulPaymentFromCashfree(orderId);
            if (verifiedPayment == null) {
                payment.setPaymentStatus(PaymentStatus.FAILED);
                payments.save(payment);
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment could not be verified as SUCCESS on Cashfree");
            }
            resolvedPaymentId = verifiedPayment.path("cf_payment_id").asText(
                resolvedPaymentId != null && !resolvedPaymentId.isBlank() ? resolvedPaymentId : orderId);
            String detectedMethod = extractPaymentMethodLabel(verifiedPayment.path("payment_method"));
            if (!detectedMethod.isBlank()) {
                resolvedMethod = detectedMethod;
            }
            signature = "cf_api_verified";
        } else {
            if (!verifySandboxSignature(orderId, clientPaymentId, signature)) {
                payment.setPaymentStatus(PaymentStatus.FAILED);
                payment.setTransactionId(clientPaymentId);
                payment.setSignature(signature);
                payments.save(payment);
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid Cashfree sandbox signature");
            }
        }

        return finalizeSuccessfulPayment(payment, resolvedPaymentId, signature, resolvedMethod);
    }

    /**
     * Marks a PENDING Cashfree order as FAILED when checkout is cancelled or aborted by the user,
     * unless Cashfree already confirms a SUCCESS payment for the order.
     */
    @Transactional
    public Payment abortPayment(Long projectId, AbortCashfreePaymentRequest request) {
        String orderId = request.orderId();
        Payment payment = payments.findByOrderIdForUpdate(orderId)
            .orElseGet(() -> payments.findByOrderId(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment order not found: " + orderId)));

        if (!payment.getProject().getProjectId().equals(projectId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment does not belong to specified project");
        }

        if (payment.getPaymentStatus() == PaymentStatus.SUCCESS) {
            return payment;
        }

        boolean isSimulatedOrder = orderId.startsWith("order_cf_sbx_") || !isRealKeyConfigured();
        if (!isSimulatedOrder) {
            JsonNode verifiedPayment = fetchSuccessfulPaymentFromCashfree(orderId);
            if (verifiedPayment != null) {
                String resolvedPaymentId = verifiedPayment.path("cf_payment_id").asText(orderId);
                String detectedMethod = extractPaymentMethodLabel(verifiedPayment.path("payment_method"));
                return finalizeSuccessfulPayment(payment, resolvedPaymentId, "cf_api_verified", detectedMethod);
            }
        }

        if (payment.getPaymentStatus() == PaymentStatus.PENDING) {
            payment.setPaymentStatus(PaymentStatus.FAILED);
            String reason = request.reason() != null && !request.reason().isBlank()
                ? request.reason().trim()
                : "Cancelled or aborted during checkout";
            String existingNotes = payment.getNotes() != null ? payment.getNotes() : "";
            if (!existingNotes.contains(reason)) {
                payment.setNotes(existingNotes.isBlank() ? reason : existingNotes + " (" + reason + ")");
            }
            payment = payments.save(payment);
        }

        return payment;
    }

    private JsonNode fetchSuccessfulPaymentFromCashfree(String orderId) {
        if (orderId == null || orderId.isBlank()) {
            return null;
        }
        try {
            String encodedOrderId = URLEncoder.encode(orderId.trim(), StandardCharsets.UTF_8);
            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(getCashfreeBaseUrl() + "/orders/" + encodedOrderId + "/payments"))
                .timeout(Duration.ofSeconds(15))
                .header("x-client-id", appId)
                .header("x-client-secret", secretKey)
                .header("x-api-version", apiVersion)
                .header("Accept", "application/json")
                .GET()
                .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                JsonNode array = objectMapper.readTree(response.body());
                if (array.isArray()) {
                    for (JsonNode item : array) {
                        if ("SUCCESS".equalsIgnoreCase(item.path("payment_status").asText())) {
                            return item;
                        }
                    }
                }
            }
        } catch (Exception e) {
            log.error("Failed to fetch payment status from Cashfree for order {}: {}", orderId, e.getMessage());
        }
        return null;
    }

    /**
     * Fetches authoritative live transaction details from Cashfree PG v3 for on-demand receipt PDF rendering.
     * Returns empty gracefully if keys are sandbox-simulated or Cashfree order lookup is unavailable.
     */
    public Optional<CashfreeTransactionDetails> fetchTransactionDetailsForReceipt(Payment payment) {
        if (payment == null || !isRealKeyConfigured()) {
            return Optional.empty();
        }
        String orderId = payment.getOrderId();
        if (orderId == null || orderId.isBlank() || orderId.startsWith("order_cf_sbx_")) {
            return Optional.empty();
        }

        JsonNode item = null;
        String cfPaymentId = payment.getTransactionId();
        if (cfPaymentId != null && !cfPaymentId.isBlank() && !cfPaymentId.equals(orderId)) {
            item = fetchSinglePaymentFromCashfree(orderId, cfPaymentId);
        }
        if (item == null) {
            item = fetchSuccessfulPaymentFromCashfree(orderId);
        }
        if (item == null) {
            return Optional.empty();
        }

        BigDecimal amt = item.hasNonNull("payment_amount")
            ? new BigDecimal(item.path("payment_amount").asText("0"))
            : payment.getAmount();
        String curr = item.path("payment_currency").asText(currency);
        String resolvedId = item.path("cf_payment_id").asText(cfPaymentId != null ? cfPaymentId : orderId);
        JsonNode methodNode = item.path("payment_method");
        String methodLabel = extractPaymentMethodLabel(methodNode);
        String methodDetail = extractPaymentMethodDetail(methodNode);
        String bankRef = item.path("bank_reference").asText("");
        String payTime = item.path("payment_completion_time").asText(item.path("payment_time").asText(""));

        return Optional.of(new CashfreeTransactionDetails(
            resolvedId,
            item.path("order_id").asText(orderId),
            amt,
            curr,
            item.path("payment_status").asText("SUCCESS"),
            methodLabel,
            methodDetail,
            bankRef,
            payTime,
            true
        ));
    }

    private JsonNode fetchSinglePaymentFromCashfree(String orderId, String cfPaymentId) {
        try {
            String encodedOrderId = URLEncoder.encode(orderId.trim(), StandardCharsets.UTF_8);
            String encodedPayId = URLEncoder.encode(cfPaymentId.trim(), StandardCharsets.UTF_8);
            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(getCashfreeBaseUrl() + "/orders/" + encodedOrderId + "/payments/" + encodedPayId))
                .timeout(Duration.ofSeconds(15))
                .header("x-client-id", appId)
                .header("x-client-secret", secretKey)
                .header("x-api-version", apiVersion)
                .header("Accept", "application/json")
                .GET()
                .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                JsonNode node = objectMapper.readTree(response.body());
                if ("SUCCESS".equalsIgnoreCase(node.path("payment_status").asText())) {
                    return node;
                }
            }
        } catch (Exception e) {
            log.warn("Could not fetch single payment {} for order {}: {}", cfPaymentId, orderId, e.getMessage());
        }
        return null;
    }

    private String extractPaymentMethodDetail(JsonNode methodNode) {
        if (methodNode == null || methodNode.isMissingNode() || methodNode.isNull()) {
            return "";
        }
        if (methodNode.has("upi")) {
            return methodNode.path("upi").path("upi_id").asText("");
        }
        if (methodNode.has("card")) {
            String net = methodNode.path("card").path("card_network").asText("");
            String num = methodNode.path("card").path("card_number").asText("");
            return (net + " " + num).trim();
        }
        if (methodNode.has("netbanking")) {
            return methodNode.path("netbanking").path("netbanking_bank_name").asText("");
        }
        if (methodNode.has("app")) {
            return methodNode.path("app").path("provider").asText("");
        }
        return "";
    }

    private String extractPaymentMethodLabel(JsonNode methodNode) {
        if (methodNode == null || methodNode.isMissingNode() || methodNode.isNull()) {
            return "CASHFREE";
        }
        if (methodNode.has("upi")) return "CASHFREE_UPI";
        if (methodNode.has("card")) return "CASHFREE_CARD";
        if (methodNode.has("netbanking")) return "CASHFREE_NETBANKING";
        if (methodNode.has("wallet")) return "CASHFREE_WALLET";
        return "CASHFREE";
    }

    private Payment finalizeSuccessfulPayment(Payment payment, String transactionId, String signature, String paymentMethod) {
        payment.setPaymentStatus(PaymentStatus.SUCCESS);
        payment.setTransactionId(transactionId != null && !transactionId.isBlank() ? transactionId : payment.getOrderId());
        payment.setSignature(signature);
        payment.setPaymentDate(LocalDateTime.now());
        if (paymentMethod != null && !paymentMethod.isBlank()) {
            payment.setPaymentMethod(paymentMethod);
        } else if (payment.getPaymentMethod() == null || payment.getPaymentMethod().isBlank()) {
            payment.setPaymentMethod("CASHFREE");
        }
        // Receipts are generated dynamically on demand as PDFs; do not persist receipt files to disk/documents.
        payment.setReceiptUrl(null);

        return payments.save(payment);
    }

    public boolean verifySandboxSignature(String orderId, String paymentId, String signature) {
        if (orderId == null || orderId.isBlank() || paymentId == null || paymentId.isBlank() || signature == null || signature.isBlank()) {
            return false;
        }
        return orderId.startsWith("order_cf_sbx_") || signature.startsWith("sig_cf_sbx_") || !isRealKeyConfigured();
    }

    /**
     * Verifies Cashfree webhook v3 signature:
     * Base64(HMAC-SHA256(secretKey, timestamp + rawPayload))
     */
    public boolean verifyWebhookSignature(String payload, String timestamp, String signature) {
        if (payload == null || timestamp == null || timestamp.isBlank() || signature == null || signature.isBlank()) {
            return false;
        }
        if (secretKey == null || secretKey.isBlank()) {
            return false;
        }
        if (secretKey.contains("placeholder")) {
            return true;
        }
        try {
            String signedPayload = timestamp + payload;
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKeySpec = new SecretKeySpec(secretKey.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(secretKeySpec);
            byte[] hash = mac.doFinal(signedPayload.getBytes(StandardCharsets.UTF_8));
            String expected = Base64.getEncoder().encodeToString(hash);
            return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), signature.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            log.error("Cashfree webhook verification error: {}", e.getMessage());
            return false;
        }
    }

    @Transactional
    public void processWebhook(String payload) {
        try {
            JsonNode root = objectMapper.readTree(payload);
            JsonNode data = root.path("data");
            String orderId = data.path("order").path("order_id").asText("");
            if (orderId.isBlank()) {
                return;
            }
            Payment payment = payments.findByOrderIdForUpdate(orderId)
                .orElseGet(() -> payments.findByOrderId(orderId).orElse(null));
            if (payment == null) {
                return;
            }
            String paymentStatus = data.path("payment").path("payment_status").asText("");
            String cfPaymentId = data.path("payment").path("cf_payment_id").asText("");
            if ("SUCCESS".equalsIgnoreCase(paymentStatus)) {
                if (payment.getPaymentStatus() != PaymentStatus.SUCCESS) {
                    String methodLabel = extractPaymentMethodLabel(data.path("payment").path("payment_method"));
                    finalizeSuccessfulPayment(payment, cfPaymentId, "cf_webhook_verified", methodLabel);
                }
            } else if ("FAILED".equalsIgnoreCase(paymentStatus) || "USER_DROPPED".equalsIgnoreCase(paymentStatus)) {
                if (payment.getPaymentStatus() == PaymentStatus.PENDING) {
                    payment.setPaymentStatus(PaymentStatus.FAILED);
                    if (!cfPaymentId.isBlank()) {
                        payment.setTransactionId(cfPaymentId);
                    }
                    payments.save(payment);
                }
            }
        } catch (Exception e) {
            log.error("Error processing Cashfree webhook payload: {}", e.getMessage());
        }
    }
}
