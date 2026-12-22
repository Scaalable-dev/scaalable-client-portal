package com.clientportal.dto.payment;

import jakarta.validation.constraints.NotBlank;

public record VerifyCashfreePaymentRequest(
    @NotBlank(message = "Cashfree order ID is required")
    String orderId,

    String paymentId,

    String signature,

    String paymentMethod
) {}
