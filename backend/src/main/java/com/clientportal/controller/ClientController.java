package com.clientportal.controller;

import com.clientportal.dto.client.AdminCreateClientResponse;
import com.clientportal.dto.client.ClientResponse;
import com.clientportal.dto.client.CreateClientRequest;
import com.clientportal.entity.Client;
import com.clientportal.repository.ClientRepository;
import com.clientportal.repository.ProjectRepository;
import com.clientportal.service.EmailNotificationService;
import jakarta.validation.Valid;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.SecureRandom;
import java.util.List;

@RestController
@RequestMapping("/api")
public class ClientController {

    private static final Logger log = LogManager.getLogger(ClientController.class);
    private static final String TEMP_PW_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final ClientRepository clients;
    private final ProjectRepository projects;
    private final PasswordEncoder encoder;
    private final EmailNotificationService emailNotificationService;
    private final String adminEmail;

    public ClientController(
            ClientRepository clients,
            ProjectRepository projects,
            PasswordEncoder encoder,
            EmailNotificationService emailNotificationService,
            @Value("${app.admin.email}") String adminEmail) {
        this.clients = clients;
        this.projects = projects;
        this.encoder = encoder;
        this.emailNotificationService = emailNotificationService;
        this.adminEmail = adminEmail != null ? adminEmail.trim() : "";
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

    @PostMapping("/admin/clients")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public AdminCreateClientResponse createClient(@Valid @RequestBody CreateClientRequest request) {
        String email = request.email().trim().toLowerCase();
        String phone = request.phone().trim();

        if (email.equalsIgnoreCase(adminEmail) || clients.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email is already registered");
        }
        if (clients.existsByPhone(phone)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Phone number is already registered");
        }

        String rawPassword = (request.password() != null && !request.password().isBlank())
            ? request.password()
            : generateTemporaryPassword();

        Client client = new Client();
        client.setCompanyName(request.companyName().trim());
        client.setCompanyAddress(request.companyAddress().trim());
        client.setCity(request.city().trim());
        client.setEmail(email);
        client.setPhone(phone);
        client.setPasswordHash(encoder.encode(rawPassword));
        Client saved = clients.save(client);

        log.info("Client registered by admin [clientId={}, email={}]", saved.getClientId(), email);
        emailNotificationService.notifyClientAccountCreated(saved, rawPassword);

        return new AdminCreateClientResponse(
            ClientResponse.of(saved, 0L),
            rawPassword,
            "Client account created successfully. Share the login credentials below with the client."
        );
    }

    private String generateTemporaryPassword() {
        StringBuilder sb = new StringBuilder("Sc");
        for (int i = 0; i < 8; i++) {
            sb.append(TEMP_PW_CHARS.charAt(RANDOM.nextInt(TEMP_PW_CHARS.length())));
        }
        sb.append("9!");
        return sb.toString();
    }
}
