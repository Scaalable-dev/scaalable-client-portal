package com.clientportal.dto.project;

import com.clientportal.entity.Project;
import com.clientportal.entity.ProjectStatus;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record ProjectResponse(
    Long projectId,
    Long clientId,
    String companyName,
    String clientEmail,
    String clientPhone,
    String clientCity,
    String companyAddress,
    Long serviceId,
    String serviceName,
    String projectName,
    String description,
    ProjectStatus projectStatus,
    BigDecimal totalAmount,
    Integer progressPercentage,
    LocalDate estimatedDeadline,
    String completedDetails,
    String scopeSummary,
    LocalDate startDate,
    LocalDate targetLaunchDate,
    String projectManagerName,
    String projectManagerEmail,
    String projectManagerPhone,
    String projectManagerRole,
    LocalDateTime createdAt
) {
    public static ProjectResponse from(Project project) {
        var client = project.getClient();
        return new ProjectResponse(
            project.getProjectId(),
            client != null ? client.getClientId() : null,
            client != null ? client.getCompanyName() : null,
            client != null ? client.getEmail() : null,
            client != null ? client.getPhone() : null,
            client != null ? client.getCity() : null,
            client != null ? client.getCompanyAddress() : null,
            project.getService() != null ? project.getService().getServiceId() : null,
            project.getService() != null ? project.getService().getName() : null,
            project.getProjectName(),
            project.getDescription(),
            project.getProjectStatus(),
            project.getTotalAmount(),
            project.getProgressPercentage() != null ? project.getProgressPercentage() : 0,
            project.getEstimatedDeadline(),
            project.getCompletedDetails(),
            project.getScopeSummary(),
            project.getStartDate(),
            project.getTargetLaunchDate(),
            project.getProjectManagerName(),
            project.getProjectManagerEmail(),
            project.getProjectManagerPhone(),
            project.getProjectManagerRole(),
            project.getCreatedAt()
        );
    }
}
