package com.clientportal.dto.ticket;

import com.clientportal.entity.TicketMessage;
import java.time.LocalDateTime;

public record TicketMessageResponse(
    Long messageId,
    Long ticketId,
    String senderEmail,
    String senderName,
    String senderRole,
    String message,
    String attachmentUrl,
    String attachmentName,
    LocalDateTime createdAt
) {
    public static TicketMessageResponse from(TicketMessage m) {
        return new TicketMessageResponse(
            m.getMessageId(),
            m.getTicket() != null ? m.getTicket().getTicketId() : null,
            m.getSenderEmail(),
            m.getSenderName(),
            m.getSenderRole(),
            m.getMessage(),
            m.getAttachmentUrl(),
            m.getAttachmentName(),
            m.getCreatedAt()
        );
    }
}
