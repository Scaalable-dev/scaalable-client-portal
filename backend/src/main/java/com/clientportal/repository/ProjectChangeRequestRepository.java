package com.clientportal.repository;

import com.clientportal.entity.ProjectChangeRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ProjectChangeRequestRepository extends JpaRepository<ProjectChangeRequest, Long> {
    List<ProjectChangeRequest> findByProject_ProjectIdOrderByCreatedAtDesc(Long projectId);
    List<ProjectChangeRequest> findAllByOrderByCreatedAtDesc();
    Optional<ProjectChangeRequest> findByIdAndProject_ProjectId(Long id, Long projectId);
    long countByProject_ProjectId(Long projectId);
    long countByProject_ProjectIdAndStatusIgnoreCase(Long projectId, String status);
    long countByStatusIgnoreCase(String status);
}
