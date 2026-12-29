package com.clientportal.service;

import com.clientportal.entity.Client;
import com.clientportal.entity.SupportTicket;
import com.clientportal.entity.TicketMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class EmailNotificationService {

    private static final Logger log = LoggerFactory.getLogger(EmailNotificationService.class);

    public void notifyTicketCreated(SupportTicket ticket) {
        String clientEmail = ticket.getClient() != null ? ticket.getClient().getEmail() : "unknown";
        String pmEmail = ticket.getAssignedContactEmail() != null ? ticket.getAssignedContactEmail() : "support@scaalable.com";

        log.info("""
            ================================================================================
            [EMAIL NOTIFICATION: TICKET CREATED]
            To: {}
            Cc: {}
            Subject: [Ticket #{}] Support Request Received: {}
            Project: {}
            Priority: {} | Status: {}
            Assigned Contact: {} ({})
            
            Hello {},
            Your support request has been logged successfully and linked to your project workspace.
            Our engineering & support team will respond directly in your portal.
            
            Ticket Overview:
            {}
            ================================================================================
            """,
            clientEmail,
            pmEmail,
            ticket.getTicketNumber(),
            ticket.getSubject(),
            ticket.getProject() != null ? ticket.getProject().getProjectName() : "General",
            ticket.getPriority(),
            ticket.getStatus(),
            ticket.getAssignedContactName(),
            ticket.getAssignedContactEmail(),
            ticket.getClient() != null ? ticket.getClient().getCompanyName() : "Client",
            ticket.getDescription()
        );
    }

    public void notifyNewMessage(SupportTicket ticket, TicketMessage msg) {
        String clientEmail = ticket.getClient() != null ? ticket.getClient().getEmail() : "unknown";
        String pmEmail = ticket.getAssignedContactEmail() != null ? ticket.getAssignedContactEmail() : "support@scaalable.com";

        String recipient = "CLIENT".equalsIgnoreCase(msg.getSenderRole()) ? pmEmail : clientEmail;

        log.info("""
            ================================================================================
            [EMAIL NOTIFICATION: NEW COMMENT/MESSAGE]
            To: {}
            Subject: [Update - Ticket #{}] New reply from {}
            Project: {}
            
            Message Content:
            {}
            ================================================================================
            """,
            recipient,
            ticket.getTicketNumber(),
            msg.getSenderName(),
            ticket.getProject() != null ? ticket.getProject().getProjectName() : "General",
            msg.getMessage()
        );
    }

    public void notifyStatusChanged(SupportTicket ticket, String oldStatus, String newStatus) {
        String clientEmail = ticket.getClient() != null ? ticket.getClient().getEmail() : "unknown";

        log.info("""
            ================================================================================
            [EMAIL NOTIFICATION: TICKET STATUS CHANGED]
            To: {}
            Subject: [Ticket #{}] Status updated to {}
            Project: {}
            Previous Status: {} -> Current Status: {}
            Assigned Contact: {} ({})
            ================================================================================
            """,
            clientEmail,
            ticket.getTicketNumber(),
            newStatus,
            ticket.getProject() != null ? ticket.getProject().getProjectName() : "General",
            oldStatus,
            newStatus,
            ticket.getAssignedContactName(),
            ticket.getAssignedContactEmail()
        );
    }

    public void notifyClientAccountCreated(Client client, String temporaryPassword) {
        if (client == null) return;
        log.info("""
            ================================================================================
            [EMAIL NOTIFICATION QUEUED: CLIENT ACCOUNT CREATED]
            To: {}
            Company: {}
            Phone: {}
            Temporary Password: [REDACTED IN LOGS - READY FOR EMAIL DISPATCH]
            Note: Copy credentials from Admin Clients screen until SMTP is configured.
            ================================================================================
            """,
            client.getEmail(),
            client.getCompanyName(),
            client.getPhone()
        );
    }
}
