package com.clientportal.repository;
import com.clientportal.entity.ProjectDocument;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface DocumentRepository extends JpaRepository<ProjectDocument, Long> {
    List<ProjectDocument> findByProject_ProjectId(Long projectId);
}
