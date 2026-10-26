package com.clientportal.entity;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "support_tickets")
public class SupportTicket {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long ticketId;

    @Column(nullable = false, unique = true, length = 50)
    private String ticketNumber;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "project_id")
    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler", "client", "service"})
    private Project project;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "client_id", nullable = false)
    @JsonIgnoreProperties({"passwordHash", "hibernateLazyInitializer", "handler"})
    private Client client;

    @Column(nullable = false, length = 200)
    private String subject;

    @Column(nullable = false, columnDefinition = "text")
    private String description;

    @Column(nullable = false, length = 30)
    private String priority = "MEDIUM"; // LOW, MEDIUM, HIGH, URGENT

    @Column(nullable = false, length = 30)
    private String status = "OPEN"; // OPEN, IN_PROGRESS, WAITING_FOR_CLIENT, RESOLVED, CLOSED

    @Column(nullable = false, length = 50)
    private String category = "TECHNICAL"; // TECHNICAL, BILLING, SCOPE, GENERAL

    @Column(length = 100)
    private String assignedContactName = "Vikram Malhotra";

    @Column(length = 100)
    private String assignedContactEmail = "support@scaalable.com";

    @Column(length = 50)
    private String assignedContactPhone = "+91 98765 43210";

    @Column(length = 100)
    private String assignedContactRole = "Senior Technical Support Lead";

    @Column
    private String attachmentUrl;

    @Column
    private String attachmentName;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    public SupportTicket() {}

    public SupportTicket(String ticketNumber, Project project, Client client, String subject, String description, String priority, String category) {
        this.ticketNumber = ticketNumber;
        this.project = project;
        this.client = client;
        this.subject = subject;
        this.description = description;
        this.priority = priority != null ? priority : "MEDIUM";
        this.category = category != null ? category : "TECHNICAL";
        this.status = "OPEN";
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    public Long getTicketId() { return ticketId; }
    public String getTicketNumber() { return ticketNumber; }
    public void setTicketNumber(String ticketNumber) { this.ticketNumber = ticketNumber; }
    public Project getProject() { return project; }
    public void setProject(Project project) { this.project = project; }
    public Client getClient() { return client; }
    public void setClient(Client client) { this.client = client; }
    public String getSubject() { return subject; }
    public void setSubject(String subject) { this.subject = subject; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getPriority() { return priority; }
    public void setPriority(String priority) { this.priority = priority; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; this.updatedAt = LocalDateTime.now(); }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getAssignedContactName() { return assignedContactName; }
    public void setAssignedContactName(String assignedContactName) { this.assignedContactName = assignedContactName; }
    public String getAssignedContactEmail() { return assignedContactEmail; }
    public void setAssignedContactEmail(String assignedContactEmail) { this.assignedContactEmail = assignedContactEmail; }
    public String getAssignedContactPhone() { return assignedContactPhone; }
    public void setAssignedContactPhone(String assignedContactPhone) { this.assignedContactPhone = assignedContactPhone; }
    public String getAssignedContactRole() { return assignedContactRole; }
    public void setAssignedContactRole(String assignedContactRole) { this.assignedContactRole = assignedContactRole; }
    public String getAttachmentUrl() { return attachmentUrl; }
    public void setAttachmentUrl(String attachmentUrl) { this.attachmentUrl = attachmentUrl; }
    public String getAttachmentName() { return attachmentName; }
    public void setAttachmentName(String attachmentName) { this.attachmentName = attachmentName; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
