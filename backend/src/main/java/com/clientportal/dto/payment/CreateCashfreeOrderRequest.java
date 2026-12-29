package com.clientportal.dto.payment;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record CreateCashfreeOrderRequest(
    @DecimalMin(value = "0.00", message = "Payment amount cannot be negative")
    @DecimalMax(value = "100000000.00", message = "Maximum payment amount is ₹10,00,00,000.00")
    @Digits(integer = 10, fraction = 2, message = "Payment amount can have at most 2 decimal places")
    BigDecimal amount,

    @Size(max = 500, message = "Notes cannot exceed 500 characters")
    String notes,

    @Size(max = 500, message = "Return URL cannot exceed 500 characters")
    String returnUrl,

    Boolean includeProject,

    @DecimalMin(value = "0.00", message = "Project payment amount cannot be negative")
    @DecimalMax(value = "100000000.00", message = "Maximum project payment amount is ₹10,00,00,000.00")
    @Digits(integer = 10, fraction = 2, message = "Project payment amount can have at most 2 decimal places")
    BigDecimal projectAmount,

    Boolean includeMaintenance
) {
    public CreateCashfreeOrderRequest(BigDecimal amount, String notes) {
        this(amount, notes, null, null, null, null);
    }

    public CreateCashfreeOrderRequest(BigDecimal amount, String notes, String returnUrl) {
        this(amount, notes, returnUrl, null, null, null);
    }
}
