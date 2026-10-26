package com.clientportal.entity;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "ticket_messages")
public class TicketMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long messageId;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "ticket_id", nullable = false)
    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    private SupportTicket ticket;

    @Column(nullable = false, length = 100)
    private String senderEmail;

    @Column(nullable = false, length = 100)
    private String senderName;

    @Column(nullable = false, length = 30)
    private String senderRole; // CLIENT, ADMIN, SUPPORT_AGENT

    @Column(nullable = false, columnDefinition = "text")
    private String message;

    @Column
    private String attachmentUrl;

    @Column
    private String attachmentName;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public TicketMessage() {}

    public TicketMessage(SupportTicket ticket, String senderEmail, String senderName, String senderRole, String message, String attachmentUrl, String attachmentName) {
        this.ticket = ticket;
        this.senderEmail = senderEmail;
        this.senderName = senderName;
        this.senderRole = senderRole;
        this.message = message;
        this.attachmentUrl = attachmentUrl;
        this.attachmentName = attachmentName;
        this.createdAt = LocalDateTime.now();
    }

    public Long getMessageId() { return messageId; }
    public SupportTicket getTicket() { return ticket; }
    public void setTicket(SupportTicket ticket) { this.ticket = ticket; }
    public String getSenderEmail() { return senderEmail; }
    public void setSenderEmail(String senderEmail) { this.senderEmail = senderEmail; }
    public String getSenderName() { return senderName; }
    public void setSenderName(String senderName) { this.senderName = senderName; }
    public String getSenderRole() { return senderRole; }
    public void setSenderRole(String senderRole) { this.senderRole = senderRole; }
    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
    public String getAttachmentUrl() { return attachmentUrl; }
    public void setAttachmentUrl(String attachmentUrl) { this.attachmentUrl = attachmentUrl; }
    public String getAttachmentName() { return attachmentName; }
    public void setAttachmentName(String attachmentName) { this.attachmentName = attachmentName; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
