package com.clientportal.dto.milestone;

import jakarta.validation.constraints.NotBlank;
import java.time.LocalDate;

public record MilestoneRequest(
    @NotBlank String title,
    String description,
    String status,
    LocalDate targetDate,
    Integer orderIndex
) {}
