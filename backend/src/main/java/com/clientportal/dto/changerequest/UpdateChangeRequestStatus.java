package com.clientportal.dto.changerequest;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateChangeRequestStatus(
    @NotBlank(message = "Status is required")
    @Pattern(
        regexp = "^(?i)(SUBMITTED|IN_REVIEW|APPROVED|REJECTED|RESOLVED)$",
        message = "Status must be SUBMITTED, IN_REVIEW, APPROVED, REJECTED, or RESOLVED"
    )
    String status,

    @Size(max = 2000, message = "Admin remarks cannot exceed 2000 characters")
    String adminRemarks
) {}
