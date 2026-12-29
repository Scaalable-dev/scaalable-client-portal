package com.clientportal.controller;

import com.clientportal.dto.payment.*;
import com.clientportal.entity.Payment;
import com.clientportal.entity.PaymentStatus;
import com.clientportal.entity.PaymentType;
import com.clientportal.entity.Project;
import com.clientportal.repository.PaymentRepository;
import com.clientportal.service.AccessService;
import com.clientportal.service.CashfreeService;
import com.clientportal.service.ProjectBillingService;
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
    private final ProjectBillingService billing;

    public PaymentController(
            PaymentRepository payments,
            AccessService access,
            CashfreeService cashfree,
            ReceiptPdfService receiptPdf,
            ProjectBillingService billing) {
        this.payments = payments;
        this.access = access;
        this.cashfree = cashfree;
        this.receiptPdf = receiptPdf;
        this.billing = billing;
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

        ProjectBillingService.BillingSnapshot snapshot = billing.compute(project);
        Page<Payment> pageResult = payments.findByProject_ProjectIdOrderByPaymentDateDescPaymentIdDesc(
            projectId,
            PageRequest.of(safePage, safeSize)
        );

        return ProjectPaymentSummaryResponse.of(
            project,
            snapshot,
            pageResult.getContent().stream().map(PaymentResponse::from).toList(),
            pageResult.getNumber(),
            pageResult.getSize(),
            pageResult.getTotalElements(),
            pageResult.getTotalPages()
        );
    }

    // Cashfree: Create Order (supports Project, Monthly Maintenance, or Combined checkout)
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
        ProjectBillingService.BillingSnapshot snapshot = billing.compute(project);

        boolean payMaintenance = Boolean.TRUE.equals(request.includeMaintenance());
        boolean payProject = request.includeProject() != null
            ? Boolean.TRUE.equals(request.includeProject())
            : !payMaintenance;

        if (!payProject && !payMaintenance) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select at least Project balance or Monthly Maintenance to pay.");
        }

        BigDecimal effectiveProjectAmount = BigDecimal.ZERO;
        if (payProject) {
            BigDecimal requestedProjectAmt = request.projectAmount() != null ? request.projectAmount() : request.amount();
            if (requestedProjectAmt == null || requestedProjectAmt.compareTo(BigDecimal.ONE) < 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Project payment amount must be at least ₹1.00.");
            }
            if (requestedProjectAmt.compareTo(snapshot.remainingAmount()) > 0) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Payment amount (₹" + requestedProjectAmt + ") exceeds remaining project balance (₹" + snapshot.remainingAmount() + ")"
                );
            }
            effectiveProjectAmount = requestedProjectAmt;
        }

        BigDecimal effectiveMaintenanceAmount = BigDecimal.ZERO;
        String maintenanceMonthsCsv = null;
        if (payMaintenance) {
            if (!snapshot.maintenanceEnabled() || snapshot.monthlyMaintenanceFee().compareTo(BigDecimal.ZERO) <= 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Monthly maintenance billing is not active for this project.");
            }
            if (snapshot.unpaidMaintenanceMonths().isEmpty() || snapshot.totalMaintenanceDue().compareTo(BigDecimal.ZERO) <= 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Monthly maintenance is already paid through " + snapshot.currentBillingMonthLabel() + ".");
            }
            effectiveMaintenanceAmount = snapshot.totalMaintenanceDue();
            maintenanceMonthsCsv = String.join(",", snapshot.unpaidMaintenanceMonths());
        }

        BigDecimal totalOrderAmount = effectiveProjectAmount.add(effectiveMaintenanceAmount);
        if (totalOrderAmount.compareTo(BigDecimal.ONE) < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Minimum payment amount is ₹1.00.");
        }

        PaymentType paymentType = (payProject && payMaintenance)
            ? PaymentType.COMBINED
            : (payMaintenance ? PaymentType.MAINTENANCE : PaymentType.PROJECT);

        String resolvedNotes = buildOrderNotes(project, paymentType, effectiveProjectAmount, effectiveMaintenanceAmount, snapshot, request.notes());
        return cashfree.createOrder(
            project,
            totalOrderAmount,
            paymentType,
            effectiveProjectAmount,
            effectiveMaintenanceAmount,
            maintenanceMonthsCsv,
            resolvedNotes,
            request.returnUrl()
        );
    }

    private String buildOrderNotes(
            Project project,
            PaymentType paymentType,
            BigDecimal projectAmt,
            BigDecimal maintAmt,
            ProjectBillingService.BillingSnapshot snapshot,
            String requestedNotes) {
        if (paymentType == PaymentType.PROJECT) {
            return (requestedNotes != null && !requestedNotes.isBlank())
                ? requestedNotes.trim()
                : "Project Payment for " + project.getProjectName();
        }
        String monthLabels = String.join(", ",
            snapshot.unpaidMaintenanceMonths().stream().map(ProjectBillingService::formatMonthLabel).toList());
        if (paymentType == PaymentType.MAINTENANCE) {
            return "Monthly Maintenance (" + monthLabels + ") for " + project.getProjectName();
        }
        return "Project Payment (₹" + projectAmt + ") + Maintenance [" + monthLabels + "] (₹" + maintAmt + ") for " + project.getProjectName();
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
        ProjectBillingService.BillingSnapshot snapshot = billing.compute(project);
        BigDecimal remaining = snapshot.remainingAmount();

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
