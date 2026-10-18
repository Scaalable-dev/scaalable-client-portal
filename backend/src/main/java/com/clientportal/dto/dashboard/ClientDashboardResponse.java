package com.clientportal.dto.dashboard;

public record ClientDashboardResponse(
    long totalProjects,
    long activeProjects,
    long pendingProjects,
    long completedProjects
) {}
