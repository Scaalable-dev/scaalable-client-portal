package com.clientportal.controller;

import com.clientportal.dto.auth.AuthResponse;
import com.clientportal.dto.auth.LoginRequest;
import com.clientportal.dto.auth.RegisterRequest;
import com.clientportal.dto.common.MessageResponse;
import com.clientportal.entity.Client;
import com.clientportal.repository.ClientRepository;
import com.clientportal.security.JwtService;
import jakarta.validation.Valid;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private static final Logger log = LogManager.getLogger(AuthController.class);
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
        String phone = request.phone().trim();

        if (email.equalsIgnoreCase(adminEmail) || clients.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email is already registered");
        }
        if (clients.existsByPhone(phone)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Phone number is already registered");
        }

        Client client = new Client();
        client.setCompanyName(request.companyName().trim());
        client.setCompanyAddress(request.companyAddress().trim());
        client.setCity(request.city().trim());
        client.setEmail(email);
        client.setPhone(phone);
        client.setPasswordHash(encoder.encode(request.password()));
        clients.save(client);
        log.info("New client registered [clientId={}, email={}]", client.getClientId(), email);

        return new MessageResponse("Registration successful. Please log in.");
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        String email = request.email().trim().toLowerCase();

        if (constantTimeEquals(email, adminEmail.trim().toLowerCase())
                && constantTimeEquals(request.password(), adminPassword)) {
            log.info("Administrator signed in [email={}]", email);
            return new AuthResponse(
                jwt.create(adminEmail.trim().toLowerCase(), "ADMIN"),
                "ADMIN",
                null,
                adminEmail.trim().toLowerCase(),
                null
            );
        }

        Client client = clients.findByEmailIgnoreCase(email)
            .orElseThrow(() -> {
                log.warn("Failed login attempt [email={}]", email);
                return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
            });

        if (!encoder.matches(request.password(), client.getPasswordHash())) {
            log.warn("Failed login attempt (invalid password) [email={}]", email);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }

        log.info("Client signed in [clientId={}, email={}]", client.getClientId(), client.getEmail());
        return new AuthResponse(
            jwt.create(client.getEmail(), "CLIENT"),
            "CLIENT",
            client.getClientId(),
            client.getEmail(),
            client.getCompanyName()
        );
    }

    @PostMapping("/refresh")
    public AuthResponse refresh(Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session expired. Please sign in again.");
        }

        boolean isAdmin = authentication.getAuthorities().stream()
            .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));

        if (isAdmin && authentication.getName().equalsIgnoreCase(adminEmail.trim())) {
            return new AuthResponse(
                jwt.create(adminEmail.trim().toLowerCase(), "ADMIN"),
                "ADMIN",
                null,
                adminEmail.trim().toLowerCase(),
                null
            );
        }

        Client client = clients.findByEmailIgnoreCase(authentication.getName())
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED, "Account no longer exists or session is invalid. Please sign in again."));

        return new AuthResponse(
            jwt.create(client.getEmail(), "CLIENT"),
            "CLIENT",
            client.getClientId(),
            client.getEmail(),
            client.getCompanyName()
        );
    }

    private boolean constantTimeEquals(String a, String b) {
        if (a == null || b == null) return false;
        return MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
    }
}
