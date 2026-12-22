package com.clientportal.service;

import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.nio.file.Path;
import java.util.Locale;
import java.util.Set;

/**
 * Shared validation for client/support multipart uploads.
 */
public final class UploadValidator {

    public static final long MAX_FILE_BYTES = 20L * 1024 * 1024;

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
        "pdf", "doc", "docx", "txt", "csv", "xls", "xlsx",
        "png", "jpg", "jpeg", "webp", "zip"
    );

    private UploadValidator() {}

    public static ValidatedFile validate(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Uploaded file is empty");
        }
        if (file.getSize() > MAX_FILE_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Maximum allowed file size is 20 MB");
        }

        String rawName = file.getOriginalFilename();
        String baseName = Path.of(rawName == null || rawName.isBlank() ? "upload.bin" : rawName)
            .getFileName()
            .toString()
            .trim();

        int dotIdx = baseName.lastIndexOf('.');
        String ext = (dotIdx >= 0 && dotIdx < baseName.length() - 1)
            ? baseName.substring(dotIdx + 1).toLowerCase(Locale.ROOT)
            : "";

        if (ext.isEmpty() || !ALLOWED_EXTENSIONS.contains(ext)) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Unsupported file type '." + ext + "'. Allowed types: PDF, DOC, DOCX, TXT, CSV, XLS, XLSX, PNG, JPG, WEBP, ZIP"
            );
        }

        String sanitizedBase = baseName.replaceAll("[^a-zA-Z0-9._-]", "_");
        return new ValidatedFile(baseName, sanitizedBase, "." + ext);
    }

    public record ValidatedFile(String originalName, String sanitizedName, String extensionWithDot) {}
}
