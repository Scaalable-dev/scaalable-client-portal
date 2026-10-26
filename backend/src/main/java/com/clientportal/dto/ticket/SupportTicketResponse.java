package com.clientportal.dto.ticket;

import com.clientportal.entity.SupportTicket;
import java.time.LocalDateTime;

public record SupportTicketResponse(
    Long ticketId,
    String ticketNumber,
    Long projectId,
    String projectName,
    Long clientId,
    String clientName,
    String clientEmail,
    String subject,
    String description,
    String priority,
    String status,
    String category,
    String assignedContactName,
    String assignedContactEmail,
    String assignedContactPhone,
    String assignedContactRole,
    String attachmentUrl,
    String attachmentName,
    long messageCount,
    LocalDateTime createdAt,
    LocalDateTime updatedAt
) {
    public static SupportTicketResponse from(SupportTicket t, long messageCount) {
        return new SupportTicketResponse(
            t.getTicketId(),
            t.getTicketNumber(),
            t.getProject() != null ? t.getProject().getProjectId() : null,
            t.getProject() != null ? t.getProject().getProjectName() : null,
            t.getClient() != null ? t.getClient().getClientId() : null,
            t.getClient() != null ? t.getClient().getCompanyName() : null,
            t.getClient() != null ? t.getClient().getEmail() : null,
            t.getSubject(),
            t.getDescription(),
            t.getPriority(),
            t.getStatus(),
            t.getCategory(),
            t.getAssignedContactName(),
            t.getAssignedContactEmail(),
            t.getAssignedContactPhone(),
            t.getAssignedContactRole(),
            t.getAttachmentUrl(),
            t.getAttachmentName(),
            messageCount,
            t.getCreatedAt(),
            t.getUpdatedAt()
        );
    }
}
