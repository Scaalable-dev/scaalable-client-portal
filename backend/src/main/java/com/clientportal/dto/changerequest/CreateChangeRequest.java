package com.clientportal.dto.changerequest;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateChangeRequest(
    @NotBlank(message = "Title is required")
    @Size(min = 3, max = 150, message = "Title must be 3 to 150 characters")
    String title,

    @NotBlank(message = "Description is required")
    @Size(min = 5, max = 5000, message = "Description must be 5 to 5000 characters")
    String description,

    @Pattern(
        regexp = "^(?i)(LOW|MEDIUM|HIGH|URGENT)?$",
        message = "Priority must be LOW, MEDIUM, HIGH, or URGENT"
    )
    String priority
) {}
