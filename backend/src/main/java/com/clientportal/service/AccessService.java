package com.clientportal.service;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.clientportal.entity.Project;
import com.clientportal.repository.ClientRepository;
import com.clientportal.repository.ProjectRepository;

@Service
public class AccessService {

    private final ProjectRepository projects;
    private final ClientRepository clients;

    public AccessService(
            ProjectRepository projects,
            ClientRepository clients) {
        this.projects = projects;
        this.clients = clients;
    }

    public boolean isAdmin(Authentication authentication) {
        return authentication != null
            && authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
    }

    public Long clientId(Authentication authentication) {
        if (authentication == null) {
            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Authentication required"
            );
        }

        return clients.findByEmailIgnoreCase(authentication.getName())
            .map(client -> client.getClientId())
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Client account not found"
            ));
    }

    @Transactional(readOnly = true)
    public Project projectForUser(
            Long projectId,
            Authentication authentication) {

        if (isAdmin(authentication)) {
            return projects.findWithClientAndServiceById(projectId)
                .orElseThrow(() -> new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Project not found"
                ));
        }

        return projects.findWithClientAndServiceByIdAndClientId(
                projectId,
                clientId(authentication))
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Project not found"
            ));
    }
}