package com.clientportal.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "services")
public class ServiceEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long serviceId;
    @Column(nullable = false, length = 100) private String name;
    @Column(columnDefinition = "text") private String description;
    @Column(nullable = false) private boolean active = true;

    public ServiceEntity() {}
    public ServiceEntity(String name, String description) { this.name = name; this.description = description; }
    public Long getServiceId() { return serviceId; }
    public String getName() { return name; }
    public void setName(String v) { name = v; }
    public String getDescription() { return description; }
    public void setDescription(String v) { description = v; }
    public boolean isActive() { return active; }
    public void setActive(boolean v) { active = v; }
}
