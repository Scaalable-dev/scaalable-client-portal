package com.clientportal.dto.dashboard;

public record AdminDashboardResponse(
    long totalClients,
    long totalServices,
    long totalProjects,
    long activeProjects,
    long pendingProjects,
    long completedProjects
) {}
