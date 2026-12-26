package com.clientportal.dto.milestone;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record MilestoneRequest(
    @NotBlank(message = "Milestone title is required")
    @Size(min = 2, max = 150, message = "Milestone title must be 2 to 150 characters")
    String title,

    @Size(max = 2000, message = "Milestone description cannot exceed 2000 characters")
    String description,

    @Pattern(
        regexp = "^(?i)(PENDING|IN_PROGRESS|COMPLETED)?$",
        message = "Status must be PENDING, IN_PROGRESS, or COMPLETED"
    )
    String status,

    LocalDate targetDate,

    @Min(value = 1, message = "Order index must be at least 1")
    @Max(value = 1000, message = "Order index cannot exceed 1000")
    Integer orderIndex
) {}
