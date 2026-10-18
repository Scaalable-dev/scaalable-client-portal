package com.clientportal.dto.project;

import com.clientportal.entity.ProjectStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateProjectStatusRequest(
    @NotNull(message = "Project status is required")
    ProjectStatus projectStatus
) {}
