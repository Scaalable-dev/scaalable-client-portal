package com.clientportal.dto.service;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ServiceRequest(
    @NotBlank(message = "Service name is required")
    @Size(min = 2, max = 100, message = "Service name must be 2 to 100 characters")
    String name,

    @Size(max = 2000, message = "Service description cannot exceed 2000 characters")
    String description,

    Boolean active
) {}
