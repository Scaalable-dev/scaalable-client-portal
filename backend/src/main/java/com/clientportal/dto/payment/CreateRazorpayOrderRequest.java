package com.clientportal.dto.payment;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record CreateRazorpayOrderRequest(
    @NotNull(message = "Payment amount is required")
    @DecimalMin(value = "1.00", message = "Minimum payment amount is ₹1.00")
    BigDecimal amount,

    String notes
) {}
