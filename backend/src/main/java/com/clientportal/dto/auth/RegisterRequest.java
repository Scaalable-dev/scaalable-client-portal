package com.clientportal.dto.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
    @NotBlank(message = "Company name is required")
    @Size(min = 2, max = 100, message = "Company name must be between 2 and 100 characters")
    String companyName,

    @NotBlank(message = "Company address is required")
    @Size(min = 3, max = 255, message = "Company address must be between 3 and 255 characters")
    String companyAddress,

    @NotBlank(message = "City is required")
    @Size(min = 2, max = 50, message = "City must be between 2 and 50 characters")
    @Pattern(regexp = "^[A-Za-z\\s.'-]+$", message = "City must contain letters only")
    String city,

    @NotBlank(message = "Email is required")
    @Size(max = 100, message = "Email cannot exceed 100 characters")
    @Pattern(
        regexp = "^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$",
        message = "Enter a valid email address"
    )
    String email,

    @NotBlank(message = "Phone number is required")
    @Pattern(
        regexp = "^[0-9]{10,15}$",
        message = "Phone number must contain 10 to 15 digits only"
    )
    String phone,

    @NotBlank(message = "Password is required")
    @Size(min = 8, max = 100, message = "Password must be 8 to 100 characters")
    @Pattern(
        regexp = "^(?=.*[A-Za-z])(?=.*\\d).{8,100}$",
        message = "Password must contain at least one letter and one number"
    )
    String password
) {}
