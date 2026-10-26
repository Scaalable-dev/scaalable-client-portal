package com.clientportal.dto.payment;

import java.math.BigDecimal;

public record RazorpayOrderResponse(
    String orderId,
    BigDecimal amount,
    Long amountInPaise,
    String currency,
    String keyId,
    Long paymentId,
    Long projectId,
    String projectName,
    String companyName,
    String clientName,
    String clientEmail,
    String clientPhone,
    boolean sandboxMode
) {}
