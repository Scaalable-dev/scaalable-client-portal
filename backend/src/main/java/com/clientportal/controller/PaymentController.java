package com.clientportal.controller;

import com.clientportal.dto.payment.*;
import com.clientportal.entity.Payment;
import com.clientportal.entity.PaymentStatus;
import com.clientportal.entity.Project;
import com.clientportal.repository.PaymentRepository;
import com.clientportal.service.AccessService;
import com.clientportal.service.RazorpayService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class PaymentController {
    private final PaymentRepository payments;
    private final AccessService access;
    private final RazorpayService razorpay;

    public PaymentController(PaymentRepository payments, AccessService access, RazorpayService razorpay) {
        this.payments = payments;
        this.access = access;
        this.razorpay = razorpay;
    }

    @GetMapping("/payments/razorpay/config")
    public Map<String, Object> getRazorpayConfig() {
        return Map.of(
            "keyId", razorpay.getKeyId(),
            "companyName", razorpay.getCompanyName(),
            "currency", razorpay.getCurrency(),
            "isSandbox", !razorpay.isRealKeyConfigured()
        );
    }

    @GetMapping("/projects/{projectId}/payments")
    @Transactional(readOnly = true)
    public ProjectPaymentSummaryResponse history(
            @PathVariable Long projectId, Authentication authentication) {
        Project project = access.projectForUser(projectId, authentication);
        List<Payment> rows = payments.findByProject_ProjectId(projectId);
        BigDecimal paid = rows.stream()
            .filter(payment -> payment.getPaymentStatus() == PaymentStatus.SUCCESS)
            .map(Payment::getAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal remaining = project.getTotalAmount().subtract(paid).max(BigDecimal.ZERO);

        return new ProjectPaymentSummaryResponse(
            project.getProjectId(),
            project.getProjectName(),
            project.getTotalAmount(),
            paid,
            remaining,
            rows.stream().map(PaymentResponse::from).toList()
        );
    }

    // Razorpay: Create Order
    @PostMapping("/projects/{projectId}/payments/razorpay/order")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public RazorpayOrderResponse createRazorpayOrder(
            @PathVariable Long projectId,
            @Valid @RequestBody CreateRazorpayOrderRequest request,
            Authentication authentication) {
        Project project = access.projectForUser(projectId, authentication);

        BigDecimal paid = payments.findByProject_ProjectId(projectId).stream()
            .filter(p -> p.getPaymentStatus() == PaymentStatus.SUCCESS)
            .map(Payment::getAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal remaining = project.getTotalAmount().subtract(paid).max(BigDecimal.ZERO);

        if (request.amount().compareTo(remaining) > 0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Payment amount (₹" + request.amount() + ") exceeds remaining project balance (₹" + remaining + ")");
        }

        return razorpay.createOrder(project, request.amount(), request.notes());
    }

    // Razorpay: Verify Payment Signature and Record Successful Transaction
    @PostMapping("/projects/{projectId}/payments/razorpay/verify")
    @Transactional
    public PaymentResponse verifyRazorpayPayment(
            @PathVariable Long projectId,
            @Valid @RequestBody VerifyRazorpayPaymentRequest request,
            Authentication authentication) {
        access.projectForUser(projectId, authentication);
        Payment payment = razorpay.verifyPayment(projectId, request);
        return PaymentResponse.from(payment);
    }

    // Razorpay: Webhook listener
    @PostMapping("/payments/razorpay/webhook")
    @ResponseStatus(HttpStatus.OK)
    public Map<String, String> handleRazorpayWebhook(
            @RequestBody String payload,
            @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature) {
        if (!razorpay.verifyWebhookSignature(payload, signature)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid webhook signature");
        }
        return Map.of("status", "ok");
    }

    // Legacy fallback endpoint (routes to Razorpay order)
    @PostMapping("/projects/{projectId}/payments")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public PaymentResponse startPayment(
            @PathVariable Long projectId,
            @Valid @RequestBody CreatePaymentRequest request,
            Authentication authentication) {
        Project project = access.projectForUser(projectId, authentication);
        BigDecimal paid = payments.findByProject_ProjectId(projectId).stream()
            .filter(payment -> payment.getPaymentStatus() == PaymentStatus.SUCCESS)
            .map(Payment::getAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal remaining = project.getTotalAmount().subtract(paid).max(BigDecimal.ZERO);

        if (request.amount().compareTo(remaining) > 0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Payment amount exceeds remaining balance");
        }

        RazorpayOrderResponse order = razorpay.createOrder(project, request.amount(), "Direct project payment");
        Payment payment = payments.findByOrderId(order.orderId()).orElseThrow();
        return PaymentResponse.from(payment);
    }

    @GetMapping("/admin/payments")
    @Transactional(readOnly = true)
    public List<PaymentResponse> allPayments() {
        return payments.findAll().stream().map(PaymentResponse::from).toList();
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
}
