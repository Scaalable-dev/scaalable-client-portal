package com.clientportal.dto.project;

import com.clientportal.entity.ProjectStatus;
import java.time.LocalDate;

public record UpdateProjectStatusRequest(
    ProjectStatus projectStatus,
    Integer progressPercentage,
    LocalDate estimatedDeadline,
    String completedDetails,
    String scopeSummary,
    LocalDate startDate,
    LocalDate targetLaunchDate,
    String projectManagerName,
    String projectManagerEmail,
    String projectManagerPhone,
    String projectManagerRole
) {}
