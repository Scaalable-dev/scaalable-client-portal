package com.clientportal.controller;

import com.clientportal.dto.payment.CreatePaymentRequest;
import com.clientportal.dto.payment.PaymentResponse;
import com.clientportal.dto.payment.PaymentStatusRequest;
import com.clientportal.dto.payment.ProjectPaymentSummaryResponse;
import com.clientportal.entity.Payment;
import com.clientportal.entity.PaymentStatus;
import com.clientportal.entity.Project;
import com.clientportal.repository.PaymentRepository;
import com.clientportal.service.AccessService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api")
public class PaymentController {
    private final PaymentRepository payments;
    private final AccessService access;

    public PaymentController(PaymentRepository payments, AccessService access) {
        this.payments = payments;
        this.access = access;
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

        Payment payment = new Payment();
        payment.setProject(project);
        payment.setAmount(request.amount());
        payment.setPaymentMethod(request.paymentMethod());
        payment.setPaymentStatus(PaymentStatus.PENDING);
        // This is a pending ledger record, not proof of a real gateway transaction.
        return PaymentResponse.from(payments.save(payment));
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
