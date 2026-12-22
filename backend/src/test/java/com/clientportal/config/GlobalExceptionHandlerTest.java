package com.clientportal.config;

import jakarta.validation.ConstraintViolationException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpInputMessage;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    @DisplayName("Should format ResponseStatusException cleanly")
    void testHandleResponseStatus() {
        ResponseStatusException ex = new ResponseStatusException(HttpStatus.NOT_FOUND, "Project not found");
        ResponseEntity<Map<String, Object>> response = handler.handleResponseStatus(ex);

        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("Project not found", response.getBody().get("message"));
        assertEquals(404, response.getBody().get("status"));
    }

    @Test
    @DisplayName("Should extract field validation errors into formatted message")
    void testHandleValidationException() throws NoSuchMethodException {
        Object target = new Object();
        BeanPropertyBindingResult bindingResult = new BeanPropertyBindingResult(target, "registerRequest");
        bindingResult.addError(new FieldError("registerRequest", "email", "Enter a valid email address"));
        bindingResult.addError(new FieldError("registerRequest", "password", "Password must contain at least 8 characters"));

        MethodArgumentNotValidException ex = new MethodArgumentNotValidException(null, bindingResult);
        ResponseEntity<Map<String, Object>> response = handler.handleValidation(ex);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().containsKey("fieldErrors"));
        String msg = (String) response.getBody().get("message");
        assertTrue(msg.contains("Enter a valid email address"));
        assertTrue(msg.contains("Password must contain at least 8 characters"));
        @SuppressWarnings("unchecked")
        Map<String, String> fieldErrors = (Map<String, String>) response.getBody().get("fieldErrors");
        assertEquals("Enter a valid email address", fieldErrors.get("email"));
        assertEquals("Password must contain at least 8 characters", fieldErrors.get("password"));
    }

    @Test
    @DisplayName("Should return 400 on malformed JSON body")
    void testHandleUnreadableBody() {
        HttpMessageNotReadableException ex = new HttpMessageNotReadableException("Malformed JSON", (HttpInputMessage) null);
        ResponseEntity<Map<String, Object>> response = handler.handleUnreadableBody(ex);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals(400, response.getBody().get("status"));
    }

    @Test
    @DisplayName("Should return 405 when HTTP method is not supported")
    void testHandleMethodNotSupported() {
        HttpRequestMethodNotSupportedException ex = new HttpRequestMethodNotSupportedException("DELETE");
        ResponseEntity<Map<String, Object>> response = handler.handleMethodNotSupported(ex);

        assertEquals(HttpStatus.METHOD_NOT_ALLOWED, response.getStatusCode());
        assertEquals(405, response.getBody().get("status"));
    }

    @Test
    @DisplayName("Should return 404 for unknown routes")
    void testHandleNotFound() {
        NoResourceFoundException ex = new NoResourceFoundException(HttpMethod.GET, "/api/unknown");
        ResponseEntity<Map<String, Object>> response = handler.handleNotFound(ex);

        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
        assertEquals(404, response.getBody().get("status"));
    }

    @Test
    @DisplayName("Should return 409 Conflict for data integrity violations without leaking SQL details")
    void testHandleDataIntegrity() {
        DataIntegrityViolationException ex = new DataIntegrityViolationException("duplicate key violates constraint uk_clients_email");
        ResponseEntity<Map<String, Object>> response = handler.handleDataIntegrity(ex);

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertEquals(409, response.getBody().get("status"));
        assertFalse(((String) response.getBody().get("message")).contains("uk_clients_email"));
    }

    @Test
    @DisplayName("Should return 400 for ConstraintViolationException")
    void testHandleConstraintViolation() {
        ConstraintViolationException ex = new ConstraintViolationException(Set.of());
        ResponseEntity<Map<String, Object>> response = handler.handleConstraintViolation(ex);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals(400, response.getBody().get("status"));
    }

    @Test
    @DisplayName("Should return 415 for unsupported Content-Type and 400 for IllegalArgumentException")
    void testHandleMediaTypeAndIllegalArgument() {
        HttpMediaTypeNotSupportedException mediaEx = new HttpMediaTypeNotSupportedException("text/plain");
        ResponseEntity<Map<String, Object>> mediaRes = handler.handleUnsupportedMediaType(mediaEx);
        assertEquals(HttpStatus.UNSUPPORTED_MEDIA_TYPE, mediaRes.getStatusCode());
        assertEquals(415, mediaRes.getBody().get("status"));

        IllegalArgumentException argEx = new IllegalArgumentException("Bad URI character");
        ResponseEntity<Map<String, Object>> argRes = handler.handleIllegalArgument(argEx);
        assertEquals(HttpStatus.BAD_REQUEST, argRes.getStatusCode());
        assertEquals(400, argRes.getBody().get("status"));
    }

    @Test
    @DisplayName("Should format MaxUploadSizeExceededException with 413 Payload Too Large")
    void testHandleMaxUploadSize() {
        MaxUploadSizeExceededException ex = new MaxUploadSizeExceededException(20 * 1024 * 1024);
        ResponseEntity<Map<String, Object>> response = handler.handleMaxUploadSize(ex);

        assertEquals(HttpStatus.PAYLOAD_TOO_LARGE, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(((String) response.getBody().get("message")).contains("20 MB"));
    }

    @Test
    @DisplayName("Should handle generic exception without leaking internal stack traces")
    void testHandleGenericException() {
        RuntimeException ex = new RuntimeException("Sensitive database driver error");
        ResponseEntity<Map<String, Object>> response = handler.handleGenericException(ex);

        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
        assertNotNull(response.getBody());
        assertFalse(((String) response.getBody().get("message")).contains("Sensitive database driver error"));
    }
}
