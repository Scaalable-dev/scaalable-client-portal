package com.clientportal.dto.project;

import com.clientportal.entity.ProjectStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record UpdateProjectStatusRequest(
    ProjectStatus projectStatus,

    @Min(value = 0, message = "Progress percentage cannot be below 0")
    @Max(value = 100, message = "Progress percentage cannot exceed 100")
    Integer progressPercentage,

    LocalDate estimatedDeadline,

    @Size(max = 5000, message = "Completed details cannot exceed 5000 characters")
    String completedDetails,

    @Size(max = 5000, message = "Scope summary cannot exceed 5000 characters")
    String scopeSummary,

    LocalDate startDate,
    LocalDate targetLaunchDate,

    @Size(max = 100, message = "Project Manager name cannot exceed 100 characters")
    String projectManagerName,

    @Size(max = 100, message = "Project Manager email cannot exceed 100 characters")
    @Pattern(
        regexp = "^$|^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$",
        message = "Enter a valid Project Manager email address"
    )
    String projectManagerEmail,

    @Size(max = 20, message = "Project Manager phone cannot exceed 20 characters")
    @Pattern(
        regexp = "^$|^\\+?[0-9\\s-]{7,20}$",
        message = "Enter a valid Project Manager phone number"
    )
    String projectManagerPhone,

    @Size(max = 100, message = "Project Manager role cannot exceed 100 characters")
    String projectManagerRole
) {}
