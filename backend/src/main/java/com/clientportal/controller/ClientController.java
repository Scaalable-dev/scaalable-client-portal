package com.clientportal.controller;

import com.clientportal.dto.client.ClientResponse;
import com.clientportal.entity.Client;
import com.clientportal.repository.ClientRepository;
import com.clientportal.repository.ProjectRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api")
public class ClientController {

    private final ClientRepository clients;
    private final ProjectRepository projects;

    public ClientController(ClientRepository clients, ProjectRepository projects) {
        this.clients = clients;
        this.projects = projects;
    }

    @GetMapping("/admin/clients")
    @Transactional(readOnly = true)
    public List<ClientResponse> listClients() {
        return clients.findAll().stream().map(client -> {
            long count = projects.countByClient_ClientId(client.getClientId());
            return ClientResponse.of(client, count);
        }).toList();
    }

    @GetMapping("/admin/clients/{id}")
    @Transactional(readOnly = true)
    public ClientResponse getClient(@PathVariable Long id) {
        Client client = clients.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Client not found"));
        long count = projects.countByClient_ClientId(client.getClientId());
        return ClientResponse.of(client, count);
    }
}
