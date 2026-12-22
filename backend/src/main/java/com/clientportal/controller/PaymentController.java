package com.clientportal.controller;

import com.clientportal.dto.payment.*;
import com.clientportal.entity.Payment;
import com.clientportal.entity.PaymentStatus;
import com.clientportal.entity.Project;
import com.clientportal.repository.PaymentRepository;
import com.clientportal.service.AccessService;
import com.clientportal.service.CashfreeService;
import com.clientportal.service.ReceiptPdfService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api")
public class PaymentController {
    private final PaymentRepository payments;
    private final AccessService access;
    private final CashfreeService cashfree;
    private final ReceiptPdfService receiptPdf;

    public PaymentController(
            PaymentRepository payments,
            AccessService access,
            CashfreeService cashfree,
            ReceiptPdfService receiptPdf) {
        this.payments = payments;
        this.access = access;
        this.cashfree = cashfree;
        this.receiptPdf = receiptPdf;
    }

    @GetMapping("/payments/cashfree/config")
    public Map<String, Object> getCashfreeConfig() {
        return Map.of(
            "appId", cashfree.getAppId(),
            "environment", cashfree.getEnvironment(),
            "companyName", cashfree.getCompanyName(),
            "currency", cashfree.getCurrency(),
            "isSandbox", !cashfree.isRealKeyConfigured()
        );
    }

    @GetMapping("/projects/{projectId}/payments")
    @Transactional(readOnly = true)
    public ProjectPaymentSummaryResponse history(
            @PathVariable Long projectId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            Authentication authentication) {
        Project project = access.projectForUser(projectId, authentication);
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));

        BigDecimal paid = payments.sumAmountByProject_ProjectIdAndPaymentStatus(projectId, PaymentStatus.SUCCESS);
        if (paid == null) paid = BigDecimal.ZERO;
        BigDecimal totalAmount = project.getTotalAmount() != null ? project.getTotalAmount() : BigDecimal.ZERO;
        BigDecimal remaining = totalAmount.subtract(paid).max(BigDecimal.ZERO);

        Page<Payment> pageResult = payments.findByProject_ProjectIdOrderByPaymentDateDescPaymentIdDesc(
            projectId,
            PageRequest.of(safePage, safeSize)
        );

        return new ProjectPaymentSummaryResponse(
            project.getProjectId(),
            project.getProjectName(),
            totalAmount,
            paid,
            remaining,
            pageResult.getContent().stream().map(PaymentResponse::from).toList(),
            pageResult.getNumber(),
            pageResult.getSize(),
            pageResult.getTotalElements(),
            pageResult.getTotalPages()
        );
    }

    // Cashfree: Create Order
    @PostMapping("/projects/{projectId}/payments/cashfree/order")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public CashfreeOrderResponse createCashfreeOrder(
            @PathVariable Long projectId,
            @Valid @RequestBody CreateCashfreeOrderRequest request,
            Authentication authentication) {
        if (access.isAdmin(authentication)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admins have read-only access to payments.");
        }
        Project project = access.projectForUser(projectId, authentication);

        BigDecimal paid = payments.findByProject_ProjectId(projectId).stream()
            .filter(p -> p.getPaymentStatus() == PaymentStatus.SUCCESS)
            .map(Payment::getAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalAmount = project.getTotalAmount() != null ? project.getTotalAmount() : BigDecimal.ZERO;
        BigDecimal remaining = totalAmount.subtract(paid).max(BigDecimal.ZERO);

        if (request.amount().compareTo(remaining) > 0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Payment amount (₹" + request.amount() + ") exceeds remaining project balance (₹" + remaining + ")");
        }

        return cashfree.createOrder(project, request.amount(), request.notes(), request.returnUrl());
    }

    // Cashfree: Verify Payment Status and Record Successful Transaction
    @PostMapping("/projects/{projectId}/payments/cashfree/verify")
    @Transactional
    public PaymentResponse verifyCashfreePayment(
            @PathVariable Long projectId,
            @Valid @RequestBody VerifyCashfreePaymentRequest request,
            Authentication authentication) {
        if (access.isAdmin(authentication)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admins have read-only access to payments.");
        }
        access.projectForUser(projectId, authentication);
        Payment payment = cashfree.verifyPayment(projectId, request);
        return PaymentResponse.from(payment);
    }

    // Cashfree: Record aborted / cancelled checkout so orders do not stay stuck as PENDING
    @PostMapping("/projects/{projectId}/payments/cashfree/abort")
    @Transactional
    public PaymentResponse abortCashfreePayment(
            @PathVariable Long projectId,
            @Valid @RequestBody AbortCashfreePaymentRequest request,
            Authentication authentication) {
        if (access.isAdmin(authentication)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admins have read-only access to payments.");
        }
        access.projectForUser(projectId, authentication);
        Payment payment = cashfree.abortPayment(projectId, request);
        return PaymentResponse.from(payment);
    }

    // Cashfree: Webhook listener (PG v3 uses x-webhook-signature and x-webhook-timestamp)
    @PostMapping("/payments/cashfree/webhook")
    @ResponseStatus(HttpStatus.OK)
    public Map<String, String> handleCashfreeWebhook(
            @RequestBody String payload,
            @RequestHeader(value = "x-webhook-timestamp", required = false) String timestamp,
            @RequestHeader(value = "x-webhook-signature", required = false) String signature) {
        if (!cashfree.verifyWebhookSignature(payload, timestamp, signature)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid webhook signature");
        }
        cashfree.processWebhook(payload);
        return Map.of("status", "ok");
    }

    // Legacy fallback endpoint (routes to Cashfree order)
    @PostMapping("/projects/{projectId}/payments")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public PaymentResponse startPayment(
            @PathVariable Long projectId,
            @Valid @RequestBody CreatePaymentRequest request,
            Authentication authentication) {
        if (access.isAdmin(authentication)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admins have read-only access to payments.");
        }
        Project project = access.projectForUser(projectId, authentication);
        BigDecimal paid = payments.findByProject_ProjectId(projectId).stream()
            .filter(payment -> payment.getPaymentStatus() == PaymentStatus.SUCCESS)
            .map(Payment::getAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalAmount = project.getTotalAmount() != null ? project.getTotalAmount() : BigDecimal.ZERO;
        BigDecimal remaining = totalAmount.subtract(paid).max(BigDecimal.ZERO);

        if (request.amount().compareTo(remaining) > 0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Payment amount exceeds remaining balance");
        }

        CashfreeOrderResponse order = cashfree.createOrder(project, request.amount(), "Direct project payment");
        Payment payment = payments.findByOrderId(order.orderId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Payment record could not be loaded"));
        return PaymentResponse.from(payment);
    }

    @GetMapping("/admin/payments")
    @Transactional(readOnly = true)
    public List<PaymentResponse> allPayments() {
        return payments.findAllByOrderByPaymentDateDescPaymentIdDesc().stream()
            .map(PaymentResponse::from)
            .toList();
    }

    @GetMapping("/admin/payments/paged")
    @Transactional(readOnly = true)
    public PagedPaymentReportResponse pagedPayments(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "ALL") String status) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));
        PageRequest pageable = PageRequest.of(safePage, safeSize);

        Page<Payment> pageResult;
        if (status != null && !"ALL".equalsIgnoreCase(status.trim()) && !status.isBlank()) {
            PaymentStatus parsedStatus;
            try {
                parsedStatus = PaymentStatus.valueOf(status.trim().toUpperCase());
            } catch (IllegalArgumentException ex) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid payment status filter: " + status);
            }
            pageResult = payments.findByPaymentStatusOrderByPaymentDateDescPaymentIdDesc(parsedStatus, pageable);
        } else {
            pageResult = payments.findAllByOrderByPaymentDateDescPaymentIdDesc(pageable);
        }

        BigDecimal successfulAmount = payments.sumAmountByPaymentStatus(PaymentStatus.SUCCESS);
        BigDecimal pendingAmount = payments.sumAmountByPaymentStatus(PaymentStatus.PENDING);
        BigDecimal failedAmount = payments.sumAmountByPaymentStatus(PaymentStatus.FAILED);

        return new PagedPaymentReportResponse(
            pageResult.getContent().stream().map(PaymentResponse::from).toList(),
            pageResult.getNumber(),
            pageResult.getSize(),
            pageResult.getTotalElements(),
            pageResult.getTotalPages(),
            payments.count(),
            successfulAmount != null ? successfulAmount : BigDecimal.ZERO,
            pendingAmount != null ? pendingAmount : BigDecimal.ZERO,
            failedAmount != null ? failedAmount : BigDecimal.ZERO
        );
    }

    @PatchMapping("/admin/payments/{paymentId}/status")
    @Transactional
    public PaymentResponse adminUpdateStatus(
            @PathVariable Long paymentId,
            @Valid @RequestBody PaymentStatusRequest request) {
        Payment payment = payments.findById(paymentId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));
        payment.setPaymentStatus(request.paymentStatus());
        if (request.transactionId() != null) {
            payment.setTransactionId(request.transactionId());
        }
        return PaymentResponse.from(payments.save(payment));
    }

    @GetMapping("/projects/{projectId}/payments/{paymentId}/receipt")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> downloadPdfReceipt(
            @PathVariable Long projectId,
            @PathVariable Long paymentId,
            Authentication authentication) {
        access.projectForUser(projectId, authentication);
        Payment payment = payments.findById(paymentId)
            .filter(p -> p.getProject() != null && projectId.equals(p.getProject().getProjectId()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));

        if (payment.getPaymentStatus() != PaymentStatus.SUCCESS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Receipts are only available for successful payments.");
        }

        Optional<CashfreeService.CashfreeTransactionDetails> gatewayDetails =
            cashfree.fetchTransactionDetailsForReceipt(payment);
        byte[] pdfBytes = receiptPdf.generateReceiptPdf(payment, gatewayDetails);

        String rawRef = payment.getTransactionId() != null && !payment.getTransactionId().isBlank()
            ? payment.getTransactionId()
            : "Payment-" + paymentId;
        String safeRef = rawRef.replaceAll("[^a-zA-Z0-9._-]", "_");

        return ResponseEntity.ok()
            .contentType(MediaType.APPLICATION_PDF)
            .header("X-Content-Type-Options", "nosniff")
            .header(HttpHeaders.CACHE_CONTROL, "no-store")
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"Receipt-" + safeRef + ".pdf\"")
            .body(pdfBytes);
    }
}
