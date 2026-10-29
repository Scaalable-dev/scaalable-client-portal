package com.clientportal.service;

import com.clientportal.entity.Client;
import com.clientportal.entity.Payment;
import com.clientportal.entity.Project;
import com.clientportal.repository.DocumentRepository;
import com.clientportal.repository.PaymentRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RazorpayServiceTest {

    @Mock
    private PaymentRepository paymentRepository;

    @Mock
    private DocumentRepository documentRepository;

    private RazorpayService razorpayService;

    @BeforeEach
    void setUp(@TempDir Path tempDir) {
        razorpayService = new RazorpayService(
                "rzp_test_placeholder",
                "placeholder_secret",
                "Scaalable Test",
                "INR",
                "placeholder_webhook_secret",
                tempDir.toString(),
                paymentRepository,
                documentRepository,
                new ObjectMapper()
        );
    }

    @Test
    @DisplayName("Should detect sandbox mode when placeholder keys are used")
    void testIsRealKeyConfigured() {
        assertFalse(razorpayService.isRealKeyConfigured());
    }

    @Test
    @DisplayName("Should create sandbox order with generated order_id")
    void testCreateOrderSandbox() {
        Client client = new Client();
        client.setCompanyName("Test Corp");
        client.setEmail("test@corp.com");

        Project project = new Project();
        project.setProjectName("Web App");
        project.setClient(client);

        when(paymentRepository.save(any(Payment.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var order = razorpayService.createOrder(project, BigDecimal.valueOf(5000), "Deposit");

        assertNotNull(order);
        assertTrue(order.orderId().startsWith("order_sbx_"));
        assertEquals(BigDecimal.valueOf(5000), order.amount());
        assertEquals(500000L, order.amountInPaise());
        assertTrue(order.sandboxMode());
    }

    @Test
    @DisplayName("Should accept valid simulated signature in sandbox mode")
    void testVerifySandboxSignature() {
        assertTrue(razorpayService.verifySignature("order_sbx_12345", "pay_sbx_999", "sig_sbx_abc"));
        assertFalse(razorpayService.verifySignature(null, "pay_123", "sig_123"));
        assertFalse(razorpayService.verifySignature("order_123", null, "sig_123"));
        assertFalse(razorpayService.verifySignature("order_123", "pay_123", null));
    }
}
