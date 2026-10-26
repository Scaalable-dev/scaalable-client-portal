package com.clientportal.dto.changerequest;

import jakarta.validation.constraints.NotBlank;

public record CreateChangeRequest(
    @NotBlank String title,
    @NotBlank String description,
    String priority
) {}
