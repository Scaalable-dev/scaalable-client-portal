package com.clientportal.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.clientportal.entity.Project;
import com.clientportal.entity.ProjectStatus;

public interface ProjectRepository extends JpaRepository<Project, Long> {

    @Query("""
        SELECT p FROM Project p
        JOIN FETCH p.client
        JOIN FETCH p.service
        """)
    List<Project> findAllWithClientAndService();

    @Query("""
        SELECT p FROM Project p
        JOIN FETCH p.client
        JOIN FETCH p.service
        WHERE p.client.clientId = :clientId
        """)
    List<Project> findAllWithClientAndServiceByClientId(
        @Param("clientId") Long clientId
    );
    List<Project> findByClient_ClientId(Long clientId);

    @Query("""
        SELECT p FROM Project p
        JOIN FETCH p.client
        JOIN FETCH p.service
        WHERE p.projectId = :projectId
        """)
    Optional<Project> findWithClientAndServiceById(
        @Param("projectId") Long projectId
    );

    @Query("""
        SELECT p FROM Project p
        JOIN FETCH p.client
        JOIN FETCH p.service
        WHERE p.projectId = :projectId
          AND p.client.clientId = :clientId
        """)
    Optional<Project> findWithClientAndServiceByIdAndClientId(
        @Param("projectId") Long projectId,
        @Param("clientId") Long clientId
    );

    long countByProjectStatus(ProjectStatus status);
    long countByClient_ClientId(Long clientId);
}