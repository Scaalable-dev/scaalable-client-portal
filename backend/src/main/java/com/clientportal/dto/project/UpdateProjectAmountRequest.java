package com.clientportal.dto.project;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record UpdateProjectAmountRequest(
    @NotNull(message = "Total amount is required")
    @DecimalMin(value = "0.00", message = "Total amount cannot be negative")
    @DecimalMax(value = "100000000.00", message = "Total amount cannot exceed ₹10,00,00,000.00")
    @Digits(integer = 10, fraction = 2, message = "Total amount can have at most 2 decimal places")
    BigDecimal totalAmount
) {}
