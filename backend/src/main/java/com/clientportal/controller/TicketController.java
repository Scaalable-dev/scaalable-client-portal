package com.clientportal.controller;

import com.clientportal.dto.ticket.*;
import com.clientportal.entity.Client;
import com.clientportal.entity.Project;
import com.clientportal.entity.SupportTicket;
import com.clientportal.entity.TicketMessage;
import com.clientportal.repository.ClientRepository;
import com.clientportal.repository.ProjectRepository;
import com.clientportal.repository.SupportTicketRepository;
import com.clientportal.repository.TicketMessageRepository;
import com.clientportal.service.AccessService;
import com.clientportal.service.EmailNotificationService;
import com.clientportal.service.UploadValidator;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class TicketController {

    private final SupportTicketRepository tickets;
    private final TicketMessageRepository messages;
    private final ProjectRepository projects;
    private final ClientRepository clients;
    private final AccessService access;
    private final EmailNotificationService emailService;
    private final Path uploadDir;

    public TicketController(
            SupportTicketRepository tickets,
            TicketMessageRepository messages,
            ProjectRepository projects,
            ClientRepository clients,
            AccessService access,
            EmailNotificationService emailService,
            @Value("${app.uploads.directory}") String directory) {
        this.tickets = tickets;
        this.messages = messages;
        this.projects = projects;
        this.clients = clients;
        this.access = access;
        this.emailService = emailService;
        this.uploadDir = Paths.get(directory).toAbsolutePath().normalize();
    }

    @GetMapping({"/tickets", "/admin/tickets"})
    @Transactional(readOnly = true)
    public List<SupportTicketResponse> listTickets(
            @RequestParam(required = false) Long projectId,
            Authentication authentication) {

        List<SupportTicket> list;
        if (access.isAdmin(authentication)) {
            if (projectId != null) {
                list = tickets.findByProject_ProjectIdOrderByUpdatedAtDesc(projectId);
            } else {
                list = tickets.findAllWithProjectAndClient();
            }
        } else {
            Long clientId = access.clientId(authentication);
            if (projectId != null) {
                access.projectForUser(projectId, authentication);
                list = tickets.findByProject_ProjectIdOrderByUpdatedAtDesc(projectId);
            } else {
                list = tickets.findByClient_ClientIdOrderByUpdatedAtDesc(clientId);
            }
        }

        return list.stream().map(t -> SupportTicketResponse.from(t, messages.countByTicket_TicketId(t.getTicketId()))).toList();
    }

    @GetMapping("/projects/{projectId}/tickets")
    @Transactional(readOnly = true)
    public List<SupportTicketResponse> listByProject(
            @PathVariable Long projectId,
            Authentication authentication) {
        access.projectForUser(projectId, authentication);
        return tickets.findByProject_ProjectIdOrderByUpdatedAtDesc(projectId)
                .stream()
                .map(t -> SupportTicketResponse.from(t, messages.countByTicket_TicketId(t.getTicketId())))
                .toList();
    }

    @GetMapping("/tickets/{ticketId}")
    @Transactional(readOnly = true)
    public SupportTicketResponse getTicket(
            @PathVariable Long ticketId,
            Authentication authentication) {
        SupportTicket ticket = getTicketForUser(ticketId, authentication);
        return SupportTicketResponse.from(ticket, messages.countByTicket_TicketId(ticketId));
    }

    @PostMapping(value = "/tickets", consumes = {MediaType.MULTIPART_FORM_DATA_VALUE})
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public SupportTicketResponse createTicketWithFile(
            @RequestParam(value = "projectId", required = false) Long projectId,
            @RequestParam("subject") String subject,
            @RequestParam("description") String description,
            @RequestParam(value = "priority", defaultValue = "MEDIUM") String priority,
            @RequestParam(value = "category", defaultValue = "TECHNICAL") String category,
            @RequestPart(value = "file", required = false) MultipartFile file,
            Authentication authentication) throws IOException {

        return processCreateTicket(projectId, subject, description, priority, category, file, authentication);
    }

    @PostMapping(value = "/tickets", consumes = {MediaType.APPLICATION_JSON_VALUE})
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public SupportTicketResponse createTicketJson(
            @Valid @RequestBody CreateTicketRequest req,
            Authentication authentication) throws IOException {

        return processCreateTicket(req.projectId(), req.subject(), req.description(), req.priority(), req.category(), null, authentication);
    }

    private SupportTicketResponse processCreateTicket(
            Long projectId,
            String subject,
            String description,
            String priority,
            String category,
            MultipartFile file,
            Authentication authentication) throws IOException {

        if (subject == null || subject.trim().length() < 3 || subject.trim().length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Subject must be between 3 and 200 characters.");
        }
        if (description == null || description.trim().length() < 5 || description.trim().length() > 5000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Description must be between 5 and 5000 characters.");
        }
        String normalizedPriority = (priority == null || priority.isBlank()) ? "MEDIUM" : priority.trim().toUpperCase();
        if (!List.of("LOW", "MEDIUM", "HIGH", "URGENT").contains(normalizedPriority)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Priority must be LOW, MEDIUM, HIGH, or URGENT.");
        }
        String normalizedCategory = (category == null || category.isBlank()) ? "TECHNICAL" : category.trim().toUpperCase();
        if (!List.of("TECHNICAL", "BILLING", "SCOPE", "GENERAL").contains(normalizedCategory)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Category must be TECHNICAL, BILLING, SCOPE, or GENERAL.");
        }

        Project project = null;
        Client client;

        if (projectId != null) {
            project = access.projectForUser(projectId, authentication);
            client = project.getClient();
        } else if (access.isAdmin(authentication)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Project ID is required when admin creates a ticket.");
        } else {
            Long clientId = access.clientId(authentication);
            client = clients.findById(clientId).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        }

        String ticketNumber = generateUniqueTicketNumber();

        SupportTicket t = new SupportTicket(ticketNumber, project, client, subject.trim(), description.trim(), normalizedPriority, normalizedCategory);

        if (project != null && project.getProjectManagerName() != null && !project.getProjectManagerName().isBlank()) {
            t.setAssignedContactName(project.getProjectManagerName());
            t.setAssignedContactEmail(project.getProjectManagerEmail());
            t.setAssignedContactPhone(project.getProjectManagerPhone());
            t.setAssignedContactRole(project.getProjectManagerRole());
        }

        if (file != null && !file.isEmpty()) {
            String savedFilename = saveAttachment(file);
            t.setAttachmentUrl(savedFilename);
            t.setAttachmentName(file.getOriginalFilename());
        }

        SupportTicket saved = tickets.save(t);

        // Record initial message in conversation
        boolean isAdmin = access.isAdmin(authentication);
        String senderRole = isAdmin ? "ADMIN" : "CLIENT";
        String senderName = isAdmin ? "Scaalable Support" : (client.getCompanyName() != null ? client.getCompanyName() : client.getEmail());
        String senderEmail = authentication.getName();

        TicketMessage initialMsg = new TicketMessage(
                saved,
                senderEmail,
                senderName,
                senderRole,
                description.trim(),
                saved.getAttachmentUrl(),
                saved.getAttachmentName()
        );
        messages.save(initialMsg);

        emailService.notifyTicketCreated(saved);

        return SupportTicketResponse.from(saved, 1);
    }

    @GetMapping("/tickets/{ticketId}/messages")
    @Transactional(readOnly = true)
    public List<TicketMessageResponse> getMessages(
            @PathVariable Long ticketId,
            Authentication authentication) {
        getTicketForUser(ticketId, authentication);
        return messages.findByTicket_TicketIdOrderByCreatedAtAsc(ticketId)
                .stream()
                .map(TicketMessageResponse::from)
                .toList();
    }

    @PostMapping(value = "/tickets/{ticketId}/messages", consumes = {MediaType.MULTIPART_FORM_DATA_VALUE})
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public TicketMessageResponse postMessageWithFile(
            @PathVariable Long ticketId,
            @RequestParam("message") String message,
            @RequestPart(value = "file", required = false) MultipartFile file,
            Authentication authentication) throws IOException {

        return processPostMessage(ticketId, message, file, authentication);
    }

    @PostMapping(value = "/tickets/{ticketId}/messages", consumes = {MediaType.APPLICATION_JSON_VALUE})
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public TicketMessageResponse postMessageJson(
            @PathVariable Long ticketId,
            @Valid @RequestBody CreateMessageRequest req,
            Authentication authentication) throws IOException {

        return processPostMessage(ticketId, req.message(), null, authentication);
    }

    private TicketMessageResponse processPostMessage(
            Long ticketId,
            String messageText,
            MultipartFile file,
            Authentication authentication) throws IOException {

        if (messageText == null || messageText.trim().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Reply message cannot be blank.");
        }
        if (messageText.trim().length() > 5000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Reply message cannot exceed 5000 characters.");
        }

        SupportTicket ticket = getTicketForUser(ticketId, authentication);

        boolean isAdmin = access.isAdmin(authentication);
        String senderRole = isAdmin ? "ADMIN" : "CLIENT";
        String senderName = isAdmin ? (ticket.getAssignedContactName() != null ? ticket.getAssignedContactName() : "Scaalable Support")
                                    : (ticket.getClient().getCompanyName() != null ? ticket.getClient().getCompanyName() : ticket.getClient().getEmail());
        String senderEmail = authentication.getName();

        String fileUrl = null;
        String fileName = null;

        if (file != null && !file.isEmpty()) {
            fileUrl = saveAttachment(file);
            fileName = file.getOriginalFilename();
        }

        TicketMessage msg = new TicketMessage(ticket, senderEmail, senderName, senderRole, messageText.trim(), fileUrl, fileName);
        TicketMessage savedMsg = messages.save(msg);

        // Update ticket's updatedAt and status if needed
        ticket.setUpdatedAt(LocalDateTime.now());
        if (!isAdmin && "WAITING_FOR_CLIENT".equalsIgnoreCase(ticket.getStatus())) {
            ticket.setStatus("IN_PROGRESS");
        } else if (isAdmin && "OPEN".equalsIgnoreCase(ticket.getStatus())) {
            ticket.setStatus("IN_PROGRESS");
        }
        tickets.save(ticket);

        emailService.notifyNewMessage(ticket, savedMsg);

        return TicketMessageResponse.from(savedMsg);
    }

    @PatchMapping("/admin/tickets/{ticketId}/status")
    @Transactional
    public SupportTicketResponse updateTicketStatus(
            @PathVariable Long ticketId,
            @Valid @RequestBody UpdateTicketStatusRequest req) {

        SupportTicket ticket = tickets.findWithProjectAndClientById(ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ticket not found"));

        String oldStatus = ticket.getStatus();

        if (req.status() != null && !req.status().isBlank()) {
            ticket.setStatus(req.status().toUpperCase());
        }
        if (req.priority() != null && !req.priority().isBlank()) {
            ticket.setPriority(req.priority().toUpperCase());
        }
        if (req.assignedContactName() != null) {
            ticket.setAssignedContactName(req.assignedContactName().trim());
        }
        if (req.assignedContactEmail() != null) {
            ticket.setAssignedContactEmail(req.assignedContactEmail().trim());
        }
        if (req.assignedContactPhone() != null) {
            ticket.setAssignedContactPhone(req.assignedContactPhone().trim());
        }
        if (req.assignedContactRole() != null) {
            ticket.setAssignedContactRole(req.assignedContactRole().trim());
        }

        SupportTicket saved = tickets.save(ticket);
        emailService.notifyStatusChanged(saved, oldStatus, saved.getStatus());

        return SupportTicketResponse.from(saved, messages.countByTicket_TicketId(ticketId));
    }

    @GetMapping("/tickets/attachments/{filename}")
    @Transactional(readOnly = true)
    public ResponseEntity<Resource> downloadAttachment(
            @PathVariable String filename,
            Authentication authentication) throws IOException {

        // Prevent path traversal
        if (filename == null || filename.contains("..") || filename.contains("/") || filename.contains("\\")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid attachment filename");
        }

        // Enforce ticket ownership for non-admin users
        if (!access.isAdmin(authentication)) {
            Long clientId = access.clientId(authentication);
            SupportTicket ownerTicket = tickets.findFirstByAttachmentUrl(filename)
                    .orElseGet(() -> messages.findFirstByAttachmentUrl(filename)
                            .map(TicketMessage::getTicket)
                            .orElse(null));
            if (ownerTicket == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Attachment not found");
            }
            if (!ownerTicket.getClient().getClientId().equals(clientId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to this attachment");
            }
        }

        Path path = uploadDir.resolve("tickets").resolve(filename).normalize();
        if (!path.startsWith(uploadDir) || !Files.exists(path)) {
            // fallback check directly in uploadDir
            path = uploadDir.resolve(filename).normalize();
            if (!path.startsWith(uploadDir) || !Files.exists(path)) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Attachment not found");
            }
        }

        Resource resource = new UrlResource(path.toUri());
        String contentType = Files.probeContentType(path);
        if (contentType == null) contentType = MediaType.APPLICATION_OCTET_STREAM_VALUE;

        String safeFileName = filename.replaceAll("[^a-zA-Z0-9._-]", "_");
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(contentType))
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + safeFileName + "\"")
                .body(resource);
    }

    private SupportTicket getTicketForUser(Long ticketId, Authentication authentication) {
        SupportTicket ticket = tickets.findWithProjectAndClientById(ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ticket not found"));

        if (!access.isAdmin(authentication)) {
            Long clientId = access.clientId(authentication);
            if (!ticket.getClient().getClientId().equals(clientId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to this ticket");
            }
        }
        return ticket;
    }

    private String generateUniqueTicketNumber() {
        long seq = 1000 + tickets.count() + 1;
        String candidate = "TCK-" + seq;
        while (tickets.existsByTicketNumber(candidate)) {
            String suffix = UUID.randomUUID().toString().substring(0, 4).toUpperCase();
            candidate = "TCK-" + seq + "-" + suffix;
        }
        return candidate;
    }

    private String saveAttachment(MultipartFile file) throws IOException {
        UploadValidator.ValidatedFile validated = UploadValidator.validate(file);
        Path dir = uploadDir.resolve("tickets");
        Files.createDirectories(dir);
        String filename = UUID.randomUUID() + validated.extensionWithDot();
        Path target = dir.resolve(filename);
        Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
        return filename;
    }
}
