package com.clientportal.entity;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "project_milestones")
public class ProjectMilestone {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long milestoneId;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "project_id", nullable = false)
    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler", "client", "service"})
    private Project project;

    @Column(nullable = false, length = 150)
    private String title;

    @Column(columnDefinition = "text")
    private String description;

    @Column(nullable = false, length = 30)
    private String status = "PENDING"; // PENDING, IN_PROGRESS, COMPLETED

    @Column
    private LocalDate targetDate;

    @Column
    private LocalDateTime completedAt;

    @Column(nullable = false)
    private Integer orderIndex = 1;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public ProjectMilestone() {}

    public ProjectMilestone(Project project, String title, String description, String status, LocalDate targetDate, Integer orderIndex) {
        this.project = project;
        this.title = title;
        this.description = description;
        this.status = status != null ? status : "PENDING";
        this.targetDate = targetDate;
        this.orderIndex = orderIndex != null ? orderIndex : 1;
        if ("COMPLETED".equalsIgnoreCase(status)) {
            this.completedAt = LocalDateTime.now();
        }
    }

    public Long getMilestoneId() { return milestoneId; }
    public Project getProject() { return project; }
    public void setProject(Project project) { this.project = project; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getStatus() { return status; }
    public void setStatus(String status) {
        this.status = status;
        if ("COMPLETED".equalsIgnoreCase(status) && this.completedAt == null) {
            this.completedAt = LocalDateTime.now();
        } else if (!"COMPLETED".equalsIgnoreCase(status)) {
            this.completedAt = null;
        }
    }
    public LocalDate getTargetDate() { return targetDate; }
    public void setTargetDate(LocalDate targetDate) { this.targetDate = targetDate; }
    public LocalDateTime getCompletedAt() { return completedAt; }
    public void setCompletedAt(LocalDateTime completedAt) { this.completedAt = completedAt; }
    public Integer getOrderIndex() { return orderIndex; }
    public void setOrderIndex(Integer orderIndex) { this.orderIndex = orderIndex; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
