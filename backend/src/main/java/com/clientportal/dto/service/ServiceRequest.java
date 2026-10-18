package com.clientportal.dto.service;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ServiceRequest(
    @NotBlank(message = "Service name is required")
    @Size(max = 100)
    String name,
    String description,
    Boolean active
) {}
