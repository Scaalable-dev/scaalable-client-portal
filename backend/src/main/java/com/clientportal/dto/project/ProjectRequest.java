package com.clientportal.dto.project;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record ProjectRequest(
    @NotNull(message = "Service ID is required")
    @Positive(message = "Service ID must be positive")
    Long serviceId,

    @NotBlank(message = "Project name is required")
    @Size(min = 2, max = 100, message = "Project name must be 2 to 100 characters")
    String projectName,

    @Size(max = 5000, message = "Project description cannot exceed 5000 characters")
    String description,

    @NotNull(message = "Project amount is required")
    @DecimalMin(value = "1.00", message = "Project amount must be at least ₹1.00")
    @DecimalMax(value = "100000000.00", message = "Project amount cannot exceed ₹10,00,00,000.00")
    @Digits(integer = 10, fraction = 2, message = "Project amount can have at most 2 decimal places")
    BigDecimal totalAmount
) {}
