package com.clientportal.controller;

import com.clientportal.dto.service.ServiceRequest;
import com.clientportal.dto.service.ServiceResponse;
import com.clientportal.entity.ServiceEntity;
import com.clientportal.repository.ServiceRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;

@RestController
@RequestMapping("/api")
public class ServiceController {
    private final ServiceRepository repo;

    public ServiceController(ServiceRepository repo) {
        this.repo = repo;
    }

    @GetMapping("/services")
    public List<ServiceResponse> list() {
        return repo.findByActiveTrueOrderByServiceIdAsc().stream().map(ServiceResponse::from).toList();
    }

    @GetMapping("/admin/services")
    public List<ServiceResponse> allForAdmin() {
        return repo.findAllByOrderByServiceIdAsc().stream().map(ServiceResponse::from).toList();
    }

    @PostMapping("/admin/services")
    @ResponseStatus(HttpStatus.CREATED)
    public ServiceResponse create(@Valid @RequestBody ServiceRequest request) {
        String name = request.name().trim();
        if (repo.existsByNameIgnoreCase(name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A service with this name already exists");
        }
        String description = request.description() != null ? request.description().trim() : null;
        ServiceEntity service = new ServiceEntity(name, description);
        if (request.active() != null) {
            service.setActive(request.active());
        }
        return ServiceResponse.from(repo.save(service));
    }

    @PutMapping("/admin/services/{id}")
    public ServiceResponse update(@PathVariable Long id, @Valid @RequestBody ServiceRequest request) {
        ServiceEntity service = repo.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Service not found"));
        String name = request.name().trim();
        if (repo.existsByNameIgnoreCaseAndServiceIdNot(name, id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Another service with this name already exists");
        }
        service.setName(name);
        service.setDescription(request.description() != null ? request.description().trim() : null);
        if (request.active() != null) {
            service.setActive(request.active());
        }
        return ServiceResponse.from(repo.save(service));
    }
}
