package com.clientportal.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
    @NotBlank(message = "Company name is required")
    @Size(max = 100)
    String companyName,

    @Size(max = 255)
    String companyAddress,

    @Size(max = 50)
    String city,

    @NotBlank(message = "Email is required")
    @Email(message = "Enter a valid email address")
    @Size(max = 100)
    String email,

    @Size(max = 20)
    String phone,

    @NotBlank(message = "Password is required")
    @Size(min = 8, message = "Password must contain at least 8 characters")
    String password
) {}
