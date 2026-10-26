package com.clientportal.dto.changerequest;

import jakarta.validation.constraints.NotBlank;

public record UpdateChangeRequestStatus(
    @NotBlank String status,
    String adminRemarks
) {}
