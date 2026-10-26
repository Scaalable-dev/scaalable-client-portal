package com.clientportal.dto.ticket;

import jakarta.validation.constraints.NotBlank;

public record CreateMessageRequest(
    @NotBlank String message
) {}
