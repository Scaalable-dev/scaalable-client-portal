package com.clientportal.dto.payment;

import com.clientportal.entity.PaymentStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record PaymentStatusRequest(
    @NotNull(message = "Payment status is required")
    PaymentStatus paymentStatus,

    @Size(max = 120)
    String transactionId
) {}
