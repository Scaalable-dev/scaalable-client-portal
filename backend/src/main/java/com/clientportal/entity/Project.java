package com.clientportal.entity;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "projects")
public class Project {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long projectId;
    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "client_id", nullable = false)
    @JsonIgnoreProperties({"passwordHash"})
    private Client client;
    @ManyToOne(optional = false, fetch = FetchType.EAGER)
    @JoinColumn(name = "service_id", nullable = false)
    private ServiceEntity service;
    @Column(nullable = false, length = 100) private String projectName;
    @Column(columnDefinition = "text") private String description;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 30)
    private ProjectStatus projectStatus = ProjectStatus.PENDING;
    @Column(nullable = false, precision = 12, scale = 2) private BigDecimal totalAmount = BigDecimal.ZERO;
    @Column private Boolean maintenanceEnabled = false;
    @Column(precision = 12, scale = 2) private BigDecimal monthlyMaintenanceFee = BigDecimal.ZERO;
    @Column(length = 7) private String maintenanceStartMonth;
    @Column private Integer progressPercentage = 0;
    @Column private LocalDate estimatedDeadline;
    @Column(columnDefinition = "text") private String completedDetails;
    @Column(columnDefinition = "text") private String scopeSummary;
    @Column private LocalDate startDate;
    @Column private LocalDate targetLaunchDate;
    @Column(length = 100) private String projectManagerName = "Scaalable Delivery Lead";
    @Column(length = 100) private String projectManagerEmail = "delivery@scaalable.com";
    @Column(length = 50) private String projectManagerPhone = "+91 98765 43210";
    @Column(length = 100) private String projectManagerRole = "Technical Project Manager";
    @Column(nullable = false) private LocalDateTime createdAt = LocalDateTime.now();

    public Project() {}
    public Long getProjectId() { return projectId; }
    public Client getClient() { return client; }
    public void setClient(Client v) { client = v; }
    public ServiceEntity getService() { return service; }
    public void setService(ServiceEntity v) { service = v; }
    public String getProjectName() { return projectName; }
    public void setProjectName(String v) { projectName = v; }
    public String getDescription() { return description; }
    public void setDescription(String v) { description = v; }
    public ProjectStatus getProjectStatus() { return projectStatus; }
    public void setProjectStatus(ProjectStatus v) { projectStatus = v; }
    public BigDecimal getTotalAmount() { return totalAmount; }
    public void setTotalAmount(BigDecimal v) { totalAmount = v; }
    public boolean isMaintenanceEnabled() { return Boolean.TRUE.equals(maintenanceEnabled); }
    public void setMaintenanceEnabled(Boolean v) { maintenanceEnabled = Boolean.TRUE.equals(v); }
    public BigDecimal getMonthlyMaintenanceFee() { return monthlyMaintenanceFee != null ? monthlyMaintenanceFee : BigDecimal.ZERO; }
    public void setMonthlyMaintenanceFee(BigDecimal v) { monthlyMaintenanceFee = v != null ? v : BigDecimal.ZERO; }
    public String getMaintenanceStartMonth() { return maintenanceStartMonth; }
    public void setMaintenanceStartMonth(String v) { maintenanceStartMonth = v; }
    public Integer getProgressPercentage() { return progressPercentage; }
    public void setProgressPercentage(Integer v) { progressPercentage = v != null ? Math.max(0, Math.min(100, v)) : 0; }
    public LocalDate getEstimatedDeadline() { return estimatedDeadline; }
    public void setEstimatedDeadline(LocalDate v) { estimatedDeadline = v; }
    public String getCompletedDetails() { return completedDetails; }
    public void setCompletedDetails(String v) { completedDetails = v; }
    public String getScopeSummary() { return scopeSummary; }
    public void setScopeSummary(String v) { scopeSummary = v; }
    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate v) { startDate = v; }
    public LocalDate getTargetLaunchDate() { return targetLaunchDate; }
    public void setTargetLaunchDate(LocalDate v) { targetLaunchDate = v; }
    public String getProjectManagerName() { return projectManagerName; }
    public void setProjectManagerName(String v) { projectManagerName = v; }
    public String getProjectManagerEmail() { return projectManagerEmail; }
    public void setProjectManagerEmail(String v) { projectManagerEmail = v; }
    public String getProjectManagerPhone() { return projectManagerPhone; }
    public void setProjectManagerPhone(String v) { projectManagerPhone = v; }
    public String getProjectManagerRole() { return projectManagerRole; }
    public void setProjectManagerRole(String v) { projectManagerRole = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
