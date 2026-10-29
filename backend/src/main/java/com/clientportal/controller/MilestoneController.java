package com.clientportal.controller;

import com.clientportal.dto.milestone.MilestoneRequest;
import com.clientportal.dto.milestone.MilestoneResponse;
import com.clientportal.entity.Project;
import com.clientportal.entity.ProjectMilestone;
import com.clientportal.entity.ProjectStatus;
import com.clientportal.repository.ProjectMilestoneRepository;
import com.clientportal.repository.ProjectRepository;
import com.clientportal.service.AccessService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/api")
public class MilestoneController {

    private final ProjectMilestoneRepository milestones;
    private final ProjectRepository projects;
    private final AccessService access;

    public MilestoneController(
            ProjectMilestoneRepository milestones,
            ProjectRepository projects,
            AccessService access) {
        this.milestones = milestones;
        this.projects = projects;
        this.access = access;
    }

    @GetMapping({"/projects/{projectId}/milestones", "/admin/projects/{projectId}/milestones"})
    @Transactional
    public List<MilestoneResponse> getMilestones(
            @PathVariable Long projectId,
            Authentication authentication) {

        Project project = access.projectForUser(projectId, authentication);

        List<ProjectMilestone> list = milestones.findByProject_ProjectIdOrderByOrderIndexAsc(projectId);
        if (list.isEmpty()) {
            list = seedDefaultMilestones(project);
        }

        return list.stream().map(MilestoneResponse::from).toList();
    }

    @PostMapping("/admin/projects/{projectId}/milestones")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public MilestoneResponse createMilestone(
            @PathVariable Long projectId,
            @Valid @RequestBody MilestoneRequest request) {

        Project project = projects.findById(projectId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Project not found"));

        Integer order = request.orderIndex();
        if (order == null || order <= 0) {
            order = (int) milestones.countByProject_ProjectId(projectId) + 1;
        }

        ProjectMilestone m = new ProjectMilestone(
                project,
                request.title().trim(),
                request.description(),
                request.status() != null ? request.status().toUpperCase() : "PENDING",
                request.targetDate(),
                order
        );

        ProjectMilestone saved = milestones.save(m);
        syncProjectProgress(project);
        return MilestoneResponse.from(saved);
    }

    @PutMapping("/admin/projects/{projectId}/milestones/{milestoneId}")
    @Transactional
    public MilestoneResponse updateMilestone(
            @PathVariable Long projectId,
            @PathVariable Long milestoneId,
            @Valid @RequestBody MilestoneRequest request) {

        Project project = projects.findById(projectId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Project not found"));

        ProjectMilestone m = milestones.findByMilestoneIdAndProject_ProjectId(milestoneId, projectId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Milestone not found"));

        m.setTitle(request.title().trim());
        m.setDescription(request.description());
        if (request.status() != null) {
            m.setStatus(request.status().toUpperCase());
        }
        if (request.targetDate() != null) {
            m.setTargetDate(request.targetDate());
        }
        if (request.orderIndex() != null) {
            m.setOrderIndex(request.orderIndex());
        }

        ProjectMilestone saved = milestones.save(m);
        syncProjectProgress(project);
        return MilestoneResponse.from(saved);
    }

    @DeleteMapping("/admin/projects/{projectId}/milestones/{milestoneId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteMilestone(
            @PathVariable Long projectId,
            @PathVariable Long milestoneId) {

        Project project = projects.findById(projectId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Project not found"));

        ProjectMilestone m = milestones.findByMilestoneIdAndProject_ProjectId(milestoneId, projectId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Milestone not found"));

        milestones.delete(m);
        syncProjectProgress(project);
    }

    private void syncProjectProgress(Project project) {
        long total = milestones.countByProject_ProjectId(project.getProjectId());
        if (total > 0) {
            long completed = milestones.countByProject_ProjectIdAndStatusIgnoreCase(project.getProjectId(), "COMPLETED");
            int pct = (int) Math.round(((double) completed / total) * 100);
            project.setProgressPercentage(pct);
            if (pct == 100) {
                project.setProjectStatus(ProjectStatus.COMPLETED);
            } else if (pct > 0 && project.getProjectStatus() == ProjectStatus.PENDING) {
                project.setProjectStatus(ProjectStatus.IN_PROGRESS);
            } else if (pct < 100 && project.getProjectStatus() == ProjectStatus.COMPLETED) {
                project.setProjectStatus(ProjectStatus.IN_PROGRESS);
            }
            projects.save(project);
        }
    }

    private List<ProjectMilestone> seedDefaultMilestones(Project project) {
        List<ProjectMilestone> list = new ArrayList<>();
        LocalDate base = project.getStartDate() != null ? project.getStartDate() : LocalDate.now();
        LocalDate deadline = project.getEstimatedDeadline() != null ? project.getEstimatedDeadline() : base.plusWeeks(6);

        long daysBetween = java.time.temporal.ChronoUnit.DAYS.between(base, deadline);
        if (daysBetween <= 0) daysBetween = 30;
        long step = Math.max(5, daysBetween / 5);

        boolean isCompleted = project.getProjectStatus() == ProjectStatus.COMPLETED || (project.getProgressPercentage() != null && project.getProgressPercentage() == 100);
        boolean isInProgress = project.getProjectStatus() == ProjectStatus.IN_PROGRESS || (project.getProgressPercentage() != null && project.getProgressPercentage() > 0);

        list.add(new ProjectMilestone(project, "1. Discovery & Scope Finalization", "Requirements gathering, architectural roadmap, and scope baseline.", isCompleted ? "COMPLETED" : (isInProgress ? "COMPLETED" : "IN_PROGRESS"), base.plusDays(step), 1));
        list.add(new ProjectMilestone(project, "2. UI/UX Design & Prototyping", "Design system, wireframes, user experience flows, and clickable prototype.", isCompleted ? "COMPLETED" : (isInProgress ? "IN_PROGRESS" : "PENDING"), base.plusDays(step * 2), 2));
        list.add(new ProjectMilestone(project, "3. Core Architecture & Feature Builds", "Frontend implementation, REST API integrations, and database models.", isCompleted ? "COMPLETED" : "PENDING", base.plusDays(step * 3), 3));
        list.add(new ProjectMilestone(project, "4. Quality Assurance & Client Review", "Cross-browser testing, security audits, and client feedback iterations.", isCompleted ? "COMPLETED" : "PENDING", base.plusDays(step * 4), 4));
        list.add(new ProjectMilestone(project, "5. Production Deployment & Launch", "Cloud provisioning, domain setup, SSL security, and go-live launch.", isCompleted ? "COMPLETED" : "PENDING", deadline, 5));

        return milestones.saveAll(list);
    }
}
