package com.clientportal.dto.project;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;

public record UpdateProjectMaintenanceRequest(
    @NotNull(message = "Maintenance enabled flag is required")
    Boolean maintenanceEnabled,

    @NotNull(message = "Monthly maintenance fee is required")
    @DecimalMin(value = "0.00", message = "Monthly maintenance fee cannot be negative")
    @DecimalMax(value = "10000000.00", message = "Monthly maintenance fee cannot exceed ₹1,00,00,000.00")
    @Digits(integer = 10, fraction = 2, message = "Monthly maintenance fee can have at most 2 decimal places")
    BigDecimal monthlyMaintenanceFee,

    @Pattern(regexp = "^$|\\d{4}-(0[1-9]|1[0-2])$", message = "Maintenance start month must use YYYY-MM format")
    String maintenanceStartMonth
) {}
