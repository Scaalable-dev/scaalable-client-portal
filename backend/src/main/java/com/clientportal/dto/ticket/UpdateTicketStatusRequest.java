package com.clientportal.dto.ticket;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateTicketStatusRequest(
    @Pattern(
        regexp = "^$|^(?i)(OPEN|IN_PROGRESS|WAITING_FOR_CLIENT|RESOLVED|CLOSED)$",
        message = "Status must be OPEN, IN_PROGRESS, WAITING_FOR_CLIENT, RESOLVED, or CLOSED"
    )
    String status,

    @Pattern(
        regexp = "^$|^(?i)(LOW|MEDIUM|HIGH|URGENT)$",
        message = "Priority must be LOW, MEDIUM, HIGH, or URGENT"
    )
    String priority,

    @Size(max = 100, message = "Contact name cannot exceed 100 characters")
    String assignedContactName,

    @Size(max = 100, message = "Contact email cannot exceed 100 characters")
    @Pattern(
        regexp = "^$|^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$",
        message = "Enter a valid contact email address"
    )
    String assignedContactEmail,

    @Size(max = 20, message = "Contact phone cannot exceed 20 characters")
    @Pattern(
        regexp = "^$|^\\+?[0-9\\s-]{7,20}$",
        message = "Enter a valid contact phone number"
    )
    String assignedContactPhone,

    @Size(max = 100, message = "Contact role cannot exceed 100 characters")
    String assignedContactRole
) {}
