package com.clientportal.dto.document;

import com.clientportal.entity.ProjectDocument;
import java.time.LocalDateTime;

public record DocumentResponse(
    Long documentId,
    Long projectId,
    String fileName,
    String uploadedBy,
    LocalDateTime uploadDate
) {
    public static DocumentResponse from(ProjectDocument document) {
        return new DocumentResponse(
            document.getDocumentId(),
            document.getProject().getProjectId(),
            document.getFileName(),
            document.getUploadedBy(),
            document.getUploadDate()
        );
    }
}
