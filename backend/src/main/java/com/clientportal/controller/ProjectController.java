package com.clientportal.controller;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.clientportal.dto.project.ProjectRequest;
import com.clientportal.dto.project.ProjectResponse;
import com.clientportal.dto.project.UpdateProjectAmountRequest;
import com.clientportal.dto.project.UpdateProjectStatusRequest;
import com.clientportal.entity.Client;
import com.clientportal.entity.PaymentStatus;
import com.clientportal.entity.Project;
import com.clientportal.entity.ProjectStatus;
import com.clientportal.entity.ServiceEntity;
import com.clientportal.repository.ClientRepository;
import com.clientportal.repository.PaymentRepository;
import com.clientportal.repository.ProjectRepository;
import com.clientportal.repository.ServiceRepository;
import com.clientportal.service.AccessService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api")
public class ProjectController {

    private final ProjectRepository projects;
    private final ClientRepository clients;
    private final ServiceRepository services;
    private final AccessService access;
    private final PaymentRepository payments;

    public ProjectController(
            ProjectRepository projects,
            ClientRepository clients,
            ServiceRepository services,
            AccessService access,
            PaymentRepository payments) {

        this.projects = projects;
        this.clients = clients;
        this.services = services;
        this.access = access;
        this.payments = payments;
    }

    // Get all projects:
    // Admin can see all projects (or filter by clientId).
    // Client can see only their own projects.
    @GetMapping({"/projects", "/admin/projects"})
    @Transactional(readOnly = true)
    public List<ProjectResponse> myProjects(
            @RequestParam(required = false) Long clientId,
            Authentication authentication) {

        List<Project> result;

        if (access.isAdmin(authentication)) {
            if (clientId != null) {
                result = projects.findAllWithClientAndServiceByClientId(clientId);
            } else {
                result = projects.findAllWithClientAndService();
            }
        } else {
            Long myClientId = access.clientId(authentication);

            result = projects.findAllWithClientAndServiceByClientId(
                myClientId
            );
        }

        return result.stream()
            .map(ProjectResponse::from)
            .toList();
    }

    // Get a single project.
    // Admin can access any project.
    // Client can access only their own project.
    @GetMapping({"/projects/{id}", "/admin/projects/{id}"})
    @Transactional(readOnly = true)
    public ProjectResponse get(
            @PathVariable Long id,
            Authentication authentication) {

        Project project = access.projectForUser(
            id,
            authentication
        );

        return ProjectResponse.from(project);
    }

    // Create a project for the authenticated client.
    // Admin cannot create a project through this endpoint.
    @PostMapping("/projects")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public ProjectResponse create(
            @Valid @RequestBody ProjectRequest request,
            Authentication authentication) {

        if (access.isAdmin(authentication)) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Use a client account to create a client project"
            );
        }

        Long clientId = access.clientId(authentication);

        Client client = clients.findById(clientId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Client account not found"
            ));

        ServiceEntity service = services.findById(
                request.serviceId()
            )
            .filter(ServiceEntity::isActive)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Service not found or inactive"
            ));

        Project project = new Project();

        project.setClient(client);
        project.setService(service);
        project.setProjectName(request.projectName().trim());
        project.setDescription(request.description());
        project.setTotalAmount(request.totalAmount());
        project.setProjectStatus(ProjectStatus.PENDING);

        Project savedProject = projects.save(project);

        return ProjectResponse.from(savedProject);
    }

    // Admin updates project status, progress, deadline, and completed details.
    @PatchMapping({"/admin/projects/{id}/status", "/admin/projects/{id}/progress"})
    @Transactional
    public ProjectResponse updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateProjectStatusRequest request) {

        if (request.startDate() != null && request.targetLaunchDate() != null
                && request.targetLaunchDate().isBefore(request.startDate())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Target launch date cannot be before project start date"
            );
        }
        if (request.startDate() != null && request.estimatedDeadline() != null
                && request.estimatedDeadline().isBefore(request.startDate())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Estimated deadline cannot be before project start date"
            );
        }

        Project project = projects
            .findWithClientAndServiceById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Project not found"
            ));

        if (request.projectStatus() != null) {
            project.setProjectStatus(request.projectStatus());
        }

        if (request.progressPercentage() != null) {
            int pct = Math.max(0, Math.min(100, request.progressPercentage()));
            project.setProgressPercentage(pct);
            // Auto-align status if not explicitly given
            if (request.projectStatus() == null) {
                if (pct == 100) {
                    project.setProjectStatus(ProjectStatus.COMPLETED);
                } else if (pct > 0 && project.getProjectStatus() == ProjectStatus.PENDING) {
                    project.setProjectStatus(ProjectStatus.IN_PROGRESS);
                } else if (pct < 100 && project.getProjectStatus() == ProjectStatus.COMPLETED) {
                    project.setProjectStatus(ProjectStatus.IN_PROGRESS);
                }
            }
        }

        if (request.estimatedDeadline() != null) {
            project.setEstimatedDeadline(request.estimatedDeadline());
        }

        if (request.completedDetails() != null) {
            project.setCompletedDetails(request.completedDetails().trim());
        }

        if (request.scopeSummary() != null) {
            project.setScopeSummary(request.scopeSummary().trim());
        }

        if (request.startDate() != null) {
            project.setStartDate(request.startDate());
        }

        if (request.targetLaunchDate() != null) {
            project.setTargetLaunchDate(request.targetLaunchDate());
        }

        if (request.projectManagerName() != null) {
            project.setProjectManagerName(request.projectManagerName().trim());
        }

        if (request.projectManagerEmail() != null) {
            project.setProjectManagerEmail(request.projectManagerEmail().trim());
        }

        if (request.projectManagerPhone() != null) {
            project.setProjectManagerPhone(request.projectManagerPhone().trim());
        }

        if (request.projectManagerRole() != null) {
            project.setProjectManagerRole(request.projectManagerRole().trim());
        }

        return ProjectResponse.from(project);
    }

    // Admin updates project amount.
    @PatchMapping("/admin/projects/{id}/amount")
    @Transactional
    public ProjectResponse updateAmount(
            @PathVariable Long id,
            @Valid @RequestBody UpdateProjectAmountRequest request) {

        Project project = projects
            .findWithClientAndServiceById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Project not found"
            ));

        BigDecimal alreadyPaid = payments.sumAmountByProject_ProjectIdAndPaymentStatus(id, PaymentStatus.SUCCESS);
        if (alreadyPaid != null && request.totalAmount().compareTo(alreadyPaid) < 0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Project budget cannot be reduced below already collected payments (₹" + alreadyPaid + ")"
            );
        }

        project.setTotalAmount(request.totalAmount());

        return ProjectResponse.from(project);
    }
}