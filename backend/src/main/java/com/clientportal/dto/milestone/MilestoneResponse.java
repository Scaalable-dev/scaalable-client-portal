package com.clientportal.dto.milestone;

import com.clientportal.entity.ProjectMilestone;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record MilestoneResponse(
    Long milestoneId,
    Long projectId,
    String title,
    String description,
    String status,
    LocalDate targetDate,
    LocalDateTime completedAt,
    Integer orderIndex,
    LocalDateTime createdAt
) {
    public static MilestoneResponse from(ProjectMilestone m) {
        return new MilestoneResponse(
            m.getMilestoneId(),
            m.getProject() != null ? m.getProject().getProjectId() : null,
            m.getTitle(),
            m.getDescription(),
            m.getStatus(),
            m.getTargetDate(),
            m.getCompletedAt(),
            m.getOrderIndex(),
            m.getCreatedAt()
        );
    }
}
