package com.clientportal.dto.ticket;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateTicketRequest(
    Long projectId,

    @NotBlank(message = "Subject is required")
    @Size(min = 3, max = 200, message = "Subject must be 3 to 200 characters")
    String subject,

    @NotBlank(message = "Description is required")
    @Size(min = 5, max = 5000, message = "Description must be 5 to 5000 characters")
    String description,

    @Pattern(
        regexp = "^(?i)(LOW|MEDIUM|HIGH|URGENT)?$",
        message = "Priority must be LOW, MEDIUM, HIGH, or URGENT"
    )
    String priority,

    @Pattern(
        regexp = "^(?i)(TECHNICAL|BILLING|SCOPE|GENERAL)?$",
        message = "Category must be TECHNICAL, BILLING, SCOPE, or GENERAL"
    )
    String category
) {}
