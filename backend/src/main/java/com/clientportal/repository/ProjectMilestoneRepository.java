package com.clientportal.repository;

import com.clientportal.entity.ProjectMilestone;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ProjectMilestoneRepository extends JpaRepository<ProjectMilestone, Long> {
    List<ProjectMilestone> findByProject_ProjectIdOrderByOrderIndexAsc(Long projectId);
    Optional<ProjectMilestone> findByMilestoneIdAndProject_ProjectId(Long milestoneId, Long projectId);
    long countByProject_ProjectId(Long projectId);
    long countByProject_ProjectIdAndStatusIgnoreCase(Long projectId, String status);
}
