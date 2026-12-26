package com.clientportal.dto.payment;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record CreateCashfreeOrderRequest(
    @NotNull(message = "Payment amount is required")
    @DecimalMin(value = "1.00", message = "Minimum payment amount is ₹1.00")
    @DecimalMax(value = "100000000.00", message = "Maximum payment amount is ₹10,00,00,000.00")
    @Digits(integer = 10, fraction = 2, message = "Payment amount can have at most 2 decimal places")
    BigDecimal amount,

    @Size(max = 500, message = "Notes cannot exceed 500 characters")
    String notes,

    @Size(max = 500, message = "Return URL cannot exceed 500 characters")
    String returnUrl
) {
    public CreateCashfreeOrderRequest(BigDecimal amount, String notes) {
        this(amount, notes, null);
    }
}
