package com.clientportal.dto.project;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record ProjectRequest(
    @NotNull(message = "Service ID is required")
    Long serviceId,

    @NotBlank(message = "Project name is required")
    @Size(max = 100)
    String projectName,

    String description,

    @NotNull(message = "Project amount is required")
    @DecimalMin(value = "0.00", message = "Project amount cannot be negative")
    BigDecimal totalAmount
) {}
