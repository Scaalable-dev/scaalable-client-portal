package com.clientportal.dto.changerequest;

import com.clientportal.entity.ProjectChangeRequest;
import java.time.LocalDateTime;

public record ChangeRequestResponse(
    Long id,
    Long projectId,
    String projectName,
    Long clientId,
    String clientName,
    String title,
    String description,
    String priority,
    String status,
    String adminRemarks,
    LocalDateTime createdAt,
    LocalDateTime updatedAt
) {
    public static ChangeRequestResponse from(ProjectChangeRequest cr) {
        return new ChangeRequestResponse(
            cr.getId(),
            cr.getProject() != null ? cr.getProject().getProjectId() : null,
            cr.getProject() != null ? cr.getProject().getProjectName() : null,
            cr.getClient() != null ? cr.getClient().getClientId() : null,
            cr.getClient() != null ? cr.getClient().getCompanyName() : null,
            cr.getTitle(),
            cr.getDescription(),
            cr.getPriority(),
            cr.getStatus(),
            cr.getAdminRemarks(),
            cr.getCreatedAt(),
            cr.getUpdatedAt()
        );
    }
}
