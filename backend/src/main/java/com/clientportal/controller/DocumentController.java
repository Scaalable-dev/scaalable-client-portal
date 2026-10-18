package com.clientportal.controller;

import com.clientportal.dto.document.DocumentResponse;
import com.clientportal.entity.ProjectDocument;
import com.clientportal.repository.DocumentRepository;
import com.clientportal.service.AccessService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import java.io.IOException;
import java.nio.file.*;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects/{projectId}/documents")
public class DocumentController {
    private final DocumentRepository documents;
    private final AccessService access;
    private final Path uploadDir;

    public DocumentController(DocumentRepository documents, AccessService access,
                              @Value("${app.uploads.directory}") String directory) {
        this.documents = documents;
        this.access = access;
        this.uploadDir = Paths.get(directory).toAbsolutePath().normalize();
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<DocumentResponse> list(@PathVariable Long projectId, Authentication authentication) {
        access.projectForUser(projectId, authentication);
        return documents.findByProject_ProjectId(projectId)
            .stream().map(DocumentResponse::from).toList();
    }

    @GetMapping("/{documentId}/download")
    @Transactional(readOnly = true)
    public ResponseEntity<Resource> download(
            @PathVariable Long projectId,
            @PathVariable Long documentId,
            Authentication authentication) throws IOException {
        access.projectForUser(projectId, authentication);
        ProjectDocument document = documents.findById(documentId)
            .filter(item -> item.getProject().getProjectId().equals(projectId))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document not found"));

        Path path = uploadDir.resolve(document.getFileUrl()).normalize();
        if (!path.startsWith(uploadDir) || !Files.exists(path)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "File not found");
        }

        Resource resource = new UrlResource(path.toUri());
        String safeFileName = document.getFileName().replace("\\", "").replace("\"", "");
        return ResponseEntity.ok()
            .contentType(MediaType.APPLICATION_OCTET_STREAM)
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + safeFileName + "\"")
            .body(resource);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public DocumentResponse upload(
            @PathVariable Long projectId,
            @RequestParam("file") MultipartFile file,
            Authentication authentication) throws IOException {
        if (access.isAdmin(authentication)) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Admins have read-only access to documents. Only clients can upload documents."
            );
        }
        var project = access.projectForUser(projectId, authentication);
        if (file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File is empty");
        }
        if (file.getSize() > 20L * 1024 * 1024) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Maximum file size is 20 MB");
        }

        String original = Path.of(
            file.getOriginalFilename() == null ? "upload.bin" : file.getOriginalFilename()
        ).getFileName().toString();
        String stored = UUID.randomUUID() + "_" + original.replaceAll("[^a-zA-Z0-9._-]", "_");
        Files.createDirectories(uploadDir);
        Files.copy(file.getInputStream(), uploadDir.resolve(stored), StandardCopyOption.REPLACE_EXISTING);

        ProjectDocument document = new ProjectDocument();
        document.setProject(project);
        document.setFileName(original);
        document.setFileUrl(stored);
        document.setUploadedBy(authentication.getName());
        document.setUploadDate(LocalDateTime.now());
        return DocumentResponse.from(documents.save(document));
    }
}
