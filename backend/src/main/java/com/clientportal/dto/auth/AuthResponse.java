package com.clientportal.dto.auth;

public record AuthResponse(
    String token,
    String role,
    Long clientId,
    String email,
    String companyName
) {}
