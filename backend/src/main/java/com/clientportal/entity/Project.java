package com.clientportal.entity;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import java.math.BigDecimal;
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
    public LocalDateTime getCreatedAt() { return createdAt; }
}
