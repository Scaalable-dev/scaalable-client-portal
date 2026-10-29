package com.clientportal.controller;

import com.clientportal.dto.auth.AuthResponse;
import com.clientportal.dto.auth.LoginRequest;
import com.clientportal.dto.auth.RegisterRequest;
import com.clientportal.dto.common.MessageResponse;
import com.clientportal.entity.Client;
import com.clientportal.repository.ClientRepository;
import com.clientportal.security.JwtService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final ClientRepository clients;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final String adminEmail;
    private final String adminPassword;

    public AuthController(
            ClientRepository clients,
            PasswordEncoder encoder,
            JwtService jwt,
            @Value("${app.admin.email}") String adminEmail,
            @Value("${app.admin.password}") String adminPassword) {
        this.clients = clients;
        this.encoder = encoder;
        this.jwt = jwt;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public MessageResponse register(@Valid @RequestBody RegisterRequest request) {
        String email = request.email().trim().toLowerCase();
        if (email.equalsIgnoreCase(adminEmail) || clients.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email is already registered");
        }

        Client client = new Client();
        client.setCompanyName(request.companyName().trim());
        client.setCompanyAddress(request.companyAddress());
        client.setCity(request.city());
        client.setEmail(email);
        client.setPhone(request.phone());
        client.setPasswordHash(encoder.encode(request.password()));
        clients.save(client);

        return new MessageResponse("Registration successful. Please log in.");
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        if (request.email().equalsIgnoreCase(adminEmail) && request.password().equals(adminPassword)) {
            return new AuthResponse(
                jwt.create(adminEmail.toLowerCase(), "ADMIN"),
                "ADMIN",
                null,
                adminEmail,
                null
            );
        }

        Client client = clients.findByEmailIgnoreCase(request.email())
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED, "Invalid email or password"));

        if (!encoder.matches(request.password(), client.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }

        return new AuthResponse(
            jwt.create(client.getEmail(), "CLIENT"),
            "CLIENT",
            client.getClientId(),
            client.getEmail(),
            client.getCompanyName()
        );
    }
}
