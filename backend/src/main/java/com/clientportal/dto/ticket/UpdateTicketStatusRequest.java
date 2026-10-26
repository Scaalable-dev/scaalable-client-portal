package com.clientportal.dto.ticket;

public record UpdateTicketStatusRequest(
    String status,
    String priority,
    String assignedContactName,
    String assignedContactEmail,
    String assignedContactPhone,
    String assignedContactRole
) {}
