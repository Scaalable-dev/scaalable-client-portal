package com.clientportal.dto.payment;

import jakarta.validation.constraints.NotBlank;

public record AbortCashfreePaymentRequest(
    @NotBlank(message = "Cashfree order ID is required")
    String orderId,

    String reason
) {}
