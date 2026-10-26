package com.clientportal.dto.ticket;

import jakarta.validation.constraints.NotBlank;

public record CreateTicketRequest(
    Long projectId,
    @NotBlank String subject,
    @NotBlank String description,
    String priority,
    String category
) {}
