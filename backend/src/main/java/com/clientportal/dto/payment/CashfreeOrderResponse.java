package com.clientportal.dto.payment;

import java.math.BigDecimal;

public record CashfreeOrderResponse(
    String orderId,
    String paymentSessionId,
    String cfOrderId,
    BigDecimal amount,
    Long amountInPaise,
    String currency,
    String appId,
    String environment,
    Long paymentId,
    Long projectId,
    String projectName,
    String companyName,
    String clientName,
    String clientEmail,
    String clientPhone,
    boolean sandboxMode
) {}
