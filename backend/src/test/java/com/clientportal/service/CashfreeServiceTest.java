package com.clientportal.service;

import com.clientportal.controller.PaymentController;
import com.clientportal.dto.payment.AbortCashfreePaymentRequest;
import com.clientportal.dto.payment.CreateCashfreeOrderRequest;
import com.clientportal.dto.payment.PaymentResponse;
import com.clientportal.dto.payment.VerifyCashfreePaymentRequest;
import com.clientportal.entity.*;
import com.clientportal.repository.PaymentRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.Authentication;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CashfreeServiceTest {

    @Mock
    private PaymentRepository paymentRepository;

    private CashfreeService cashfreeService;
    private ReceiptPdfService receiptPdfService;

    @BeforeEach
    void setUp() {
        cashfreeService = new CashfreeService(
                "cf_test_placeholder",
                "placeholder_secret",
                "sandbox",
                "2023-08-01",
                "Scaalable Test",
                "INR",
                paymentRepository,
                new ObjectMapper()
        );
        receiptPdfService = new ReceiptPdfService("Scaalable Test");
    }

    @Test
    @DisplayName("Should detect sandbox mode when placeholder keys are used")
    void testIsRealKeyConfigured() {
        assertFalse(cashfreeService.isRealKeyConfigured());
        assertEquals("sandbox", cashfreeService.getEnvironment());
    }

    @Test
    @DisplayName("Should create Cashfree sandbox order with paymentSessionId")
    void testCreateOrderSandbox() {
        Client client = new Client();
        client.setCompanyName("Test Corp");
        client.setEmail("test@corp.com");

        Project project = new Project();
        project.setProjectName("Web App");
        project.setClient(client);

        when(paymentRepository.save(any(Payment.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var order = cashfreeService.createOrder(project, BigDecimal.valueOf(5000), "Deposit");

        assertNotNull(order);
        assertTrue(order.orderId().startsWith("order_cf_sbx_"));
        assertTrue(order.paymentSessionId().startsWith("session_sbx_"));
        assertEquals(BigDecimal.valueOf(5000), order.amount());
        assertEquals(500000L, order.amountInPaise());
        assertEquals("sandbox", order.environment());
        assertTrue(order.sandboxMode());
    }

    @Test
    @DisplayName("Should verify Cashfree sandbox payment without storing files and generate on-demand PDF receipt")
    void testVerifySandboxPaymentSuccess() throws Exception {
        Client client = new Client();
        client.setCompanyName("Test Corp");
        client.setEmail("test@corp.com");
        client.setPhone("9876543210");

        Project project = new Project();
        project.setProjectName("Portal App");
        project.setClient(client);
        var projectIdField = Project.class.getDeclaredField("projectId");
        projectIdField.setAccessible(true);
        projectIdField.set(project, 42L);

        Payment pending = new Payment();
        var payIdField = Payment.class.getDeclaredField("paymentId");
        payIdField.setAccessible(true);
        payIdField.set(pending, 7L);
        pending.setProject(project);
        pending.setAmount(BigDecimal.valueOf(2500));
        pending.setOrderId("order_cf_sbx_12345");
        pending.setPaymentStatus(PaymentStatus.PENDING);

        when(paymentRepository.findByOrderId("order_cf_sbx_12345")).thenReturn(Optional.of(pending));
        when(paymentRepository.save(any(Payment.class))).thenAnswer(inv -> inv.getArgument(0));

        VerifyCashfreePaymentRequest req = new VerifyCashfreePaymentRequest(
                "order_cf_sbx_12345",
                "cfpay_sbx_999",
                "sig_cf_sbx_abc",
                "CASHFREE_UPI"
        );

        Payment verified = cashfreeService.verifyPayment(42L, req);

        assertEquals(PaymentStatus.SUCCESS, verified.getPaymentStatus());
        assertEquals("cfpay_sbx_999", verified.getTransactionId());
        assertEquals("CASHFREE_UPI", verified.getPaymentMethod());
        assertNull(verified.getReceiptUrl());

        PaymentResponse dto = PaymentResponse.from(verified);
        assertEquals("/api/projects/42/payments/7/receipt", dto.receiptUrl());

        byte[] pdfBytes = receiptPdfService.generateReceiptPdf(
                verified,
                Optional.of(new CashfreeService.CashfreeTransactionDetails(
                        "cfpay_sbx_999", "order_cf_sbx_12345", BigDecimal.valueOf(2500),
                        "INR", "SUCCESS", "CASHFREE_UPI", "client@okaxis", "UTR123456789", "2026-12-18T19:00:00+05:30", true
                ))
        );
        assertNotNull(pdfBytes);
        assertTrue(pdfBytes.length > 500);
        assertEquals("%PDF-", new String(pdfBytes, 0, 5, StandardCharsets.US_ASCII));
    }

    @Test
    @DisplayName("Should verify Cashfree v3 HMAC-SHA256 Base64 webhook signatures accurately")
    void testVerifyWebhookSignature() throws Exception {
        String secret = "live_super_secret_key_123";
        CashfreeService liveService = new CashfreeService(
                "cf_live_app_123",
                secret,
                "production",
                "2023-08-01",
                "Scaalable Portal",
                "INR",
                paymentRepository,
                new ObjectMapper()
        );

        assertTrue(liveService.isRealKeyConfigured());
        assertEquals("production", liveService.getEnvironment());

        String timestamp = "1700000000";
        String payload = "{\"data\":{\"order\":{\"order_id\":\"order_123\"},\"payment\":{\"payment_status\":\"SUCCESS\"}}}";
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String validSig = Base64.getEncoder().encodeToString(mac.doFinal((timestamp + payload).getBytes(StandardCharsets.UTF_8)));

        assertTrue(liveService.verifyWebhookSignature(payload, timestamp, validSig));
        assertFalse(liveService.verifyWebhookSignature(payload, timestamp, "tampered_signature"));
        assertFalse(liveService.verifyWebhookSignature(payload, null, validSig));
        assertFalse(liveService.verifyWebhookSignature(null, timestamp, validSig));
    }

    @Test
    @DisplayName("Should mark pending payment as FAILED when checkout is aborted")
    void testAbortPendingPaymentMarksFailed() throws Exception {
        Project project = new Project();
        var projectIdField = Project.class.getDeclaredField("projectId");
        projectIdField.setAccessible(true);
        projectIdField.set(project, 15L);

        Payment pending = new Payment();
        pending.setProject(project);
        pending.setAmount(BigDecimal.valueOf(1000));
        pending.setOrderId("order_cf_sbx_abort_1");
        pending.setPaymentStatus(PaymentStatus.PENDING);
        pending.setNotes("Advance payment");

        when(paymentRepository.findByOrderId("order_cf_sbx_abort_1")).thenReturn(Optional.of(pending));
        when(paymentRepository.save(any(Payment.class))).thenAnswer(inv -> inv.getArgument(0));

        Payment aborted = cashfreeService.abortPayment(
                15L,
                new AbortCashfreePaymentRequest("order_cf_sbx_abort_1", "User closed checkout")
        );

        assertEquals(PaymentStatus.FAILED, aborted.getPaymentStatus());
        assertTrue(aborted.getNotes().contains("User closed checkout"));
    }

    @Test
    @DisplayName("Should return paginated newest-first project and admin payments")
    void testPagedPaymentEndpoints() throws Exception {
        AccessService accessService = org.mockito.Mockito.mock(AccessService.class);
        Authentication auth = org.mockito.Mockito.mock(Authentication.class);
        ProjectBillingService billingService = new ProjectBillingService(paymentRepository);
        PaymentController controller = new PaymentController(paymentRepository, accessService, cashfreeService, receiptPdfService, billingService);

        Project project = new Project();
        var pidField = Project.class.getDeclaredField("projectId");
        pidField.setAccessible(true);
        pidField.set(project, 5L);
        project.setProjectName("Paged Proj");
        project.setTotalAmount(BigDecimal.valueOf(10000));

        Payment p = new Payment();
        var payField = Payment.class.getDeclaredField("paymentId");
        payField.setAccessible(true);
        payField.set(p, 55L);
        p.setProject(project);
        p.setAmount(BigDecimal.valueOf(2500));
        p.setPaymentType(PaymentType.PROJECT);
        p.setProjectAmount(BigDecimal.valueOf(2500));
        p.setPaymentStatus(PaymentStatus.SUCCESS);
        p.setTransactionId("cfpay_55");

        when(accessService.projectForUser(5L, auth)).thenReturn(project);
        when(paymentRepository.findByProject_ProjectId(5L)).thenReturn(java.util.List.of(p));
        when(paymentRepository.findByProject_ProjectIdOrderByPaymentDateDescPaymentIdDesc(5L, PageRequest.of(1, 10)))
                .thenReturn(new PageImpl<>(java.util.Collections.nCopies(5, p), PageRequest.of(1, 10), 15));

        var projSummary = controller.history(5L, 1, 10, auth);
        assertEquals(1, projSummary.page());
        assertEquals(10, projSummary.size());
        assertEquals(15L, projSummary.totalPayments());
        assertEquals(2, projSummary.totalPages());
        assertEquals(0, BigDecimal.valueOf(2500).compareTo(projSummary.paidAmount()));
        assertEquals(0, BigDecimal.valueOf(7500).compareTo(projSummary.remainingAmount()));
        assertEquals(25, projSummary.paidPercent());
        assertEquals(5, projSummary.payments().size());

        when(paymentRepository.findByPaymentStatusOrderByPaymentDateDescPaymentIdDesc(PaymentStatus.SUCCESS, PageRequest.of(0, 10)))
                .thenReturn(new PageImpl<>(java.util.List.of(p), PageRequest.of(0, 10), 12));
        when(paymentRepository.sumAmountByPaymentStatus(PaymentStatus.SUCCESS)).thenReturn(BigDecimal.valueOf(5000));
        when(paymentRepository.sumAmountByPaymentStatus(PaymentStatus.PENDING)).thenReturn(BigDecimal.ZERO);
        when(paymentRepository.sumAmountByPaymentStatus(PaymentStatus.FAILED)).thenReturn(BigDecimal.ZERO);
        when(paymentRepository.count()).thenReturn(20L);

        var adminPaged = controller.pagedPayments(0, 10, "SUCCESS");
        assertEquals(0, adminPaged.page());
        assertEquals(12L, adminPaged.totalElements());
        assertEquals(2, adminPaged.totalPages());
        assertEquals(20L, adminPaged.totalTransactions());
        assertEquals(BigDecimal.valueOf(5000), adminPaged.successfulAmount());
    }

    @Test
    @DisplayName("Should track overdue + current maintenance independently of project budget and refresh automatically next month")
    void testMaintenanceCarryForwardAndCombinedCheckout() throws Exception {
        ProjectBillingService billingService = new ProjectBillingService(paymentRepository);
        Project project = new Project();
        var pidField = Project.class.getDeclaredField("projectId");
        pidField.setAccessible(true);
        pidField.set(project, 77L);
        project.setProjectName("SaaS Build");
        project.setTotalAmount(BigDecimal.valueOf(10000));
        project.setMaintenanceEnabled(true);
        project.setMonthlyMaintenanceFee(BigDecimal.valueOf(1500));
        project.setMaintenanceStartMonth("2026-10");

        Payment octMaint = new Payment();
        octMaint.setProject(project);
        octMaint.setAmount(BigDecimal.valueOf(1500));
        octMaint.setPaymentType(PaymentType.MAINTENANCE);
        octMaint.setProjectAmount(BigDecimal.ZERO);
        octMaint.setMaintenanceAmount(BigDecimal.valueOf(1500));
        octMaint.setMaintenanceMonths("2026-10");
        octMaint.setPaymentStatus(PaymentStatus.SUCCESS);

        var decSnapshot = billingService.computeFromPayments(project, java.util.List.of(octMaint), java.time.YearMonth.of(2026, 12));
        assertEquals(0, decSnapshot.paidAmount().compareTo(BigDecimal.ZERO));
        assertEquals(0, decSnapshot.remainingAmount().compareTo(BigDecimal.valueOf(10000)));
        assertEquals(0, decSnapshot.paidPercent());
        assertEquals("OVERDUE", decSnapshot.maintenanceStatus());
        assertEquals(java.util.List.of("2026-11"), decSnapshot.overdueMaintenanceMonths());
        assertEquals(java.util.List.of("2026-11", "2026-12"), decSnapshot.unpaidMaintenanceMonths());
        assertEquals(0, BigDecimal.valueOf(3000).compareTo(decSnapshot.totalMaintenanceDue()));
        assertFalse(decSnapshot.maintenancePaidThisMonth());

        Payment combinedPay = new Payment();
        combinedPay.setProject(project);
        combinedPay.setAmount(BigDecimal.valueOf(8000));
        combinedPay.setPaymentType(PaymentType.COMBINED);
        combinedPay.setProjectAmount(BigDecimal.valueOf(5000));
        combinedPay.setMaintenanceAmount(BigDecimal.valueOf(3000));
        combinedPay.setMaintenanceMonths("2026-11,2026-12");
        combinedPay.setPaymentStatus(PaymentStatus.SUCCESS);

        var afterDecPay = billingService.computeFromPayments(project, java.util.List.of(octMaint, combinedPay), java.time.YearMonth.of(2026, 12));
        assertEquals(0, BigDecimal.valueOf(5000).compareTo(afterDecPay.paidAmount()));
        assertEquals(50, afterDecPay.paidPercent());
        assertEquals("PAID", afterDecPay.maintenanceStatus());
        assertTrue(afterDecPay.maintenancePaidThisMonth());
        assertTrue(afterDecPay.unpaidMaintenanceMonths().isEmpty());
        assertEquals(0, BigDecimal.ZERO.compareTo(afterDecPay.totalMaintenanceDue()));

        // Automatically becomes DUE again when calendar advances to Jan 2027
        var janSnapshot = billingService.computeFromPayments(project, java.util.List.of(octMaint, combinedPay), java.time.YearMonth.of(2027, 1));
        assertEquals("DUE", janSnapshot.maintenanceStatus());
        assertFalse(janSnapshot.maintenancePaidThisMonth());
        assertEquals(java.util.List.of("2027-01"), janSnapshot.unpaidMaintenanceMonths());
        assertTrue(janSnapshot.overdueMaintenanceMonths().isEmpty());
        assertEquals(0, BigDecimal.valueOf(1500).compareTo(janSnapshot.totalMaintenanceDue()));
    }

    @Test
    @DisplayName("Should create combined Cashfree order validating project portion and server-computed maintenance due")
    void testCombinedCashfreeOrderCreation() throws Exception {
        AccessService accessService = org.mockito.Mockito.mock(AccessService.class);
        Authentication auth = org.mockito.Mockito.mock(Authentication.class);
        ProjectBillingService billingService = new ProjectBillingService(paymentRepository);
        PaymentController controller = new PaymentController(paymentRepository, accessService, cashfreeService, receiptPdfService, billingService);

        Client client = new Client();
        client.setCompanyName("Acme");
        client.setEmail("acme@test.com");

        Project project = new Project();
        var pidField = Project.class.getDeclaredField("projectId");
        pidField.setAccessible(true);
        pidField.set(project, 88L);
        project.setClient(client);
        project.setProjectName("Maintenance + Build");
        project.setTotalAmount(BigDecimal.valueOf(10000));
        project.setMaintenanceEnabled(true);
        project.setMonthlyMaintenanceFee(BigDecimal.valueOf(2000));
        project.setMaintenanceStartMonth(java.time.YearMonth.now().minusMonths(1).toString());

        when(accessService.isAdmin(auth)).thenReturn(false);
        when(accessService.projectForUser(88L, auth)).thenReturn(project);
        when(paymentRepository.findByProject_ProjectId(88L)).thenReturn(java.util.List.of());
        when(paymentRepository.save(any(Payment.class))).thenAnswer(inv -> inv.getArgument(0));

        var order = controller.createCashfreeOrder(
            88L,
            new CreateCashfreeOrderRequest(null, null, null, true, BigDecimal.valueOf(3000), true),
            auth
        );

        // 3000 project + 2 unpaid months * 2000 = 7000
        assertEquals(0, BigDecimal.valueOf(7000).compareTo(order.amount()));
    }
}
