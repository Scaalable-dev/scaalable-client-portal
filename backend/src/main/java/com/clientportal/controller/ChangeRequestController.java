package com.clientportal.controller;

import com.clientportal.dto.changerequest.ChangeRequestResponse;
import com.clientportal.dto.changerequest.CreateChangeRequest;
import com.clientportal.dto.changerequest.UpdateChangeRequestStatus;
import com.clientportal.entity.Client;
import com.clientportal.entity.Project;
import com.clientportal.entity.ProjectChangeRequest;
import com.clientportal.repository.ClientRepository;
import com.clientportal.repository.ProjectChangeRequestRepository;
import com.clientportal.repository.ProjectRepository;
import com.clientportal.service.AccessService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api")
public class ChangeRequestController {

    private final ProjectChangeRequestRepository changeRequests;
    private final ProjectRepository projects;
    private final ClientRepository clients;
    private final AccessService access;

    public ChangeRequestController(
            ProjectChangeRequestRepository changeRequests,
            ProjectRepository projects,
            ClientRepository clients,
            AccessService access) {
        this.changeRequests = changeRequests;
        this.projects = projects;
        this.clients = clients;
        this.access = access;
    }

    @GetMapping({"/projects/{projectId}/change-requests", "/admin/projects/{projectId}/change-requests"})
    @Transactional(readOnly = true)
    public List<ChangeRequestResponse> list(
            @PathVariable Long projectId,
            Authentication authentication) {

        access.projectForUser(projectId, authentication);
        return changeRequests.findByProject_ProjectIdOrderByCreatedAtDesc(projectId)
                .stream()
                .map(ChangeRequestResponse::from)
                .toList();
    }

    @PostMapping("/projects/{projectId}/change-requests")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public ChangeRequestResponse create(
            @PathVariable Long projectId,
            @Valid @RequestBody CreateChangeRequest request,
            Authentication authentication) {

        Project project = access.projectForUser(projectId, authentication);
        Long clientId = access.isAdmin(authentication) ? project.getClient().getClientId() : access.clientId(authentication);

        Client client = clients.findById(clientId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Client not found"));

        ProjectChangeRequest cr = new ProjectChangeRequest(
                project,
                client,
                request.title().trim(),
                request.description().trim(),
                request.priority() != null ? request.priority().toUpperCase() : "MEDIUM"
        );

        ProjectChangeRequest saved = changeRequests.save(cr);
        return ChangeRequestResponse.from(saved);
    }

    @GetMapping("/admin/change-requests")
    @Transactional(readOnly = true)
    public List<ChangeRequestResponse> listAllForAdmin(Authentication authentication) {
        if (!access.isAdmin(authentication)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin access required");
        }
        return changeRequests.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(ChangeRequestResponse::from)
                .toList();
    }

    @PatchMapping({"/admin/projects/{projectId}/change-requests/{id}", "/admin/change-requests/{id}"})
    @Transactional
    public ChangeRequestResponse updateStatus(
            @PathVariable(required = false) Long projectId,
            @PathVariable Long id,
            @Valid @RequestBody UpdateChangeRequestStatus request) {

        ProjectChangeRequest cr = projectId != null
                ? changeRequests.findByIdAndProject_ProjectId(id, projectId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Change request not found"))
                : changeRequests.findById(id)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Change request not found"));

        if (request.status() != null && !request.status().isBlank()) {
            cr.setStatus(request.status().toUpperCase());
        }
        if (request.adminRemarks() != null) {
            cr.setAdminRemarks(request.adminRemarks().trim());
        }

        ProjectChangeRequest saved = changeRequests.save(cr);
        return ChangeRequestResponse.from(saved);
    }

    @DeleteMapping({"/projects/{projectId}/change-requests/{id}", "/admin/projects/{projectId}/change-requests/{id}", "/admin/change-requests/{id}"})
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void delete(
            @PathVariable(required = false) Long projectId,
            @PathVariable Long id,
            Authentication authentication) {

        ProjectChangeRequest cr;
        if (projectId != null) {
            access.projectForUser(projectId, authentication);
            cr = changeRequests.findByIdAndProject_ProjectId(id, projectId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Change request not found"));
        } else {
            if (!access.isAdmin(authentication)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin access required");
            }
            cr = changeRequests.findById(id)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Change request not found"));
        }

        if (!access.isAdmin(authentication)) {
            Long clientId = access.clientId(authentication);
            if (!cr.getClient().getClientId().equals(clientId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not authorized to delete this request");
            }
        }

        changeRequests.delete(cr);
    }
}
