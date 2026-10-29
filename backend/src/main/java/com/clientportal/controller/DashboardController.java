package com.clientportal.controller;

import com.clientportal.dto.dashboard.AdminDashboardResponse;
import com.clientportal.dto.dashboard.ClientDashboardResponse;
import com.clientportal.entity.ProjectStatus;
import com.clientportal.repository.ClientRepository;
import com.clientportal.repository.ProjectRepository;
import com.clientportal.repository.ServiceRepository;
import com.clientportal.service.AccessService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    private final ClientRepository clients;
    private final ServiceRepository services;
    private final ProjectRepository projects;
    private final AccessService access;

    public DashboardController(ClientRepository clients, ServiceRepository services,
                               ProjectRepository projects, AccessService access) {
        this.clients = clients;
        this.services = services;
        this.projects = projects;
        this.access = access;
    }

    // Dashboard intentionally contains no money-related fields.
    @GetMapping("/client")
    public ClientDashboardResponse client(Authentication authentication) {
        if (access.isAdmin(authentication)) {
            return new ClientDashboardResponse(0, 0, 0, 0);
        }
        Long clientId = access.clientId(authentication);
        var mine = projects.findByClient_ClientId(clientId);
        return new ClientDashboardResponse(
            mine.size(),
            mine.stream().filter(p -> p.getProjectStatus() == ProjectStatus.IN_PROGRESS).count(),
            mine.stream().filter(p -> p.getProjectStatus() == ProjectStatus.PENDING).count(),
            mine.stream().filter(p -> p.getProjectStatus() == ProjectStatus.COMPLETED).count()
        );
    }

    @GetMapping("/admin")
    public AdminDashboardResponse admin() {
        return new AdminDashboardResponse(
            clients.count(),
            services.count(),
            projects.count(),
            projects.countByProjectStatus(ProjectStatus.IN_PROGRESS),
            projects.countByProjectStatus(ProjectStatus.PENDING),
            projects.countByProjectStatus(ProjectStatus.COMPLETED)
        );
    }
}
