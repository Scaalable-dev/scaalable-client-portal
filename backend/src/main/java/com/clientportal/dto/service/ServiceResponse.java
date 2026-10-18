package com.clientportal.dto.service;

import com.clientportal.entity.ServiceEntity;

public record ServiceResponse(
    Long serviceId,
    String name,
    String description,
    boolean active
) {
    public static ServiceResponse from(ServiceEntity service) {
        return new ServiceResponse(
            service.getServiceId(),
            service.getName(),
            service.getDescription(),
            service.isActive()
        );
    }
}
