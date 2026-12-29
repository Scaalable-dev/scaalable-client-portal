package com.clientportal.security;

import com.clientportal.controller.AuthController;
import com.clientportal.controller.ClientController;
import com.clientportal.controller.ServiceController;
import com.clientportal.dto.auth.AuthResponse;
import com.clientportal.dto.auth.LoginRequest;
import com.clientportal.dto.client.AdminCreateClientResponse;
import com.clientportal.dto.client.CreateClientRequest;
import com.clientportal.dto.service.ServiceRequest;
import com.clientportal.entity.Client;
import com.clientportal.entity.ServiceEntity;
import com.clientportal.repository.ClientRepository;
import com.clientportal.repository.ProjectRepository;
import com.clientportal.repository.ServiceRepository;
import com.clientportal.service.EmailNotificationService;
import com.clientportal.service.UploadValidator;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AuthAndValidationTest {

    private static Validator validator;

    @BeforeAll
    static void initValidator() {
        validator = Validation.buildDefaultValidatorFactory().getValidator();
    }

    @Test
    @DisplayName("CreateClientRequest rejects non-digit phones, invalid emails, weak passwords, and invalid cities")
    void testCreateClientValidationRules() {
        CreateClientRequest invalid = new CreateClientRequest(
            "Acme Corp",
            "123 Business Park",
            "Mumbai123",
            "bad-email@domain",
            "98765-abc10",
            "weak"
        );

        Set<ConstraintViolation<CreateClientRequest>> violations = validator.validate(invalid);
        Set<String> invalidFields = violations.stream()
            .map(v -> v.getPropertyPath().toString())
            .collect(java.util.stream.Collectors.toSet());
        assertEquals(Set.of("city", "email", "phone", "password"), invalidFields);

        CreateClientRequest validWithBlankPwd = new CreateClientRequest(
            "Acme Corp",
            "123 Business Park",
            "New Delhi",
            "client@acmecorp.com",
            "9876543210",
            ""
        );
        assertTrue(validator.validate(validWithBlankPwd).isEmpty());
    }

    @Test
    @DisplayName("ClientController creates clients with generated temp password and rejects duplicates with 409 Conflict")
    void testAdminCreateClientAndDuplicateChecks() {
        ClientRepository clients = mock(ClientRepository.class);
        ProjectRepository projects = mock(ProjectRepository.class);
        PasswordEncoder encoder = new BCryptPasswordEncoder();
        EmailNotificationService emailService = mock(EmailNotificationService.class);
        ClientController controller = new ClientController(clients, projects, encoder, emailService, "admin@portal.test");

        CreateClientRequest req = new CreateClientRequest(
            "Acme Corp", "123 Park", "Mumbai", "client@acme.com", "9876543210", ""
        );

        when(clients.existsByEmailIgnoreCase("client@acme.com")).thenReturn(true);
        ResponseStatusException emailEx = assertThrows(ResponseStatusException.class, () -> controller.createClient(req));
        assertEquals(HttpStatus.CONFLICT, emailEx.getStatusCode());

        when(clients.existsByEmailIgnoreCase("client@acme.com")).thenReturn(false);
        when(clients.existsByPhone("9876543210")).thenReturn(true);
        ResponseStatusException phoneEx = assertThrows(ResponseStatusException.class, () -> controller.createClient(req));
        assertEquals(HttpStatus.CONFLICT, phoneEx.getStatusCode());

        when(clients.existsByPhone("9876543210")).thenReturn(false);
        when(clients.save(any(Client.class))).thenAnswer(inv -> {
            Client c = inv.getArgument(0);
            ReflectionTestUtils.setField(c, "clientId", 101L);
            return c;
        });

        AdminCreateClientResponse created = controller.createClient(req);
        assertNotNull(created.temporaryPassword());
        assertTrue(created.temporaryPassword().length() >= 10);
        assertEquals("client@acme.com", created.client().email());
        assertEquals(101L, created.client().clientId());
        verify(emailService, times(1)).notifyClientAccountCreated(any(Client.class), eq(created.temporaryPassword()));
    }

    @Test
    @DisplayName("AuthController verifies admin and client logins and rejects invalid password with 401")
    void testLoginFlows() {
        ClientRepository clients = mock(ClientRepository.class);
        PasswordEncoder encoder = new BCryptPasswordEncoder();
        JwtService jwt = new JwtService("super-secret-jwt-signing-key-that-is-at-least-32-bytes-long!", 60);
        AuthController controller = new AuthController(clients, encoder, jwt, "admin@portal.test", "AdminPass123!");

        AuthResponse adminRes = controller.login(new LoginRequest("ADMIN@portal.test", "AdminPass123!"));
        assertEquals("ADMIN", adminRes.role());

        Client client = new Client();
        ReflectionTestUtils.setField(client, "clientId", 42L);
        client.setEmail("client@acme.com");
        client.setCompanyName("Acme Corp");
        client.setPasswordHash(encoder.encode("SecretPass1"));
        when(clients.findByEmailIgnoreCase("client@acme.com")).thenReturn(Optional.of(client));

        AuthResponse clientRes = controller.login(new LoginRequest("Client@Acme.com", "SecretPass1"));
        assertEquals("CLIENT", clientRes.role());
        assertEquals(42L, clientRes.clientId());

        ResponseStatusException badPwd = assertThrows(
            ResponseStatusException.class,
            () -> controller.login(new LoginRequest("client@acme.com", "WrongPass9"))
        );
        assertEquals(HttpStatus.UNAUTHORIZED, badPwd.getStatusCode());
    }

    @Test
    @DisplayName("ServiceController rejects duplicate service names with 409 Conflict")
    void testServiceDuplicateCheck() {
        ServiceRepository repo = mock(ServiceRepository.class);
        ServiceController controller = new ServiceController(repo);

        when(repo.existsByNameIgnoreCase("Cloud Setup")).thenReturn(true);
        ResponseStatusException createEx = assertThrows(
            ResponseStatusException.class,
            () -> controller.create(new ServiceRequest("Cloud Setup", "Infrastructure", true))
        );
        assertEquals(HttpStatus.CONFLICT, createEx.getStatusCode());

        ServiceEntity existing = new ServiceEntity("AI Bot", "Chat");
        when(repo.findById(5L)).thenReturn(Optional.of(existing));
        when(repo.existsByNameIgnoreCaseAndServiceIdNot("Cloud Setup", 5L)).thenReturn(true);
        ResponseStatusException updateEx = assertThrows(
            ResponseStatusException.class,
            () -> controller.update(5L, new ServiceRequest("Cloud Setup", "Updated", true))
        );
        assertEquals(HttpStatus.CONFLICT, updateEx.getStatusCode());
    }

    @Test
    @DisplayName("UploadValidator blocks dangerous or oversized uploads and accepts valid documents")
    void testUploadValidator() {
        MockMultipartFile htmlFile = new MockMultipartFile(
            "file", "payload.html", "text/html", "<script>alert(1)</script>".getBytes()
        );
        ResponseStatusException badExt = assertThrows(ResponseStatusException.class, () -> UploadValidator.validate(htmlFile));
        assertEquals(HttpStatus.BAD_REQUEST, badExt.getStatusCode());

        MockMultipartFile emptyFile = new MockMultipartFile("file", "empty.pdf", "application/pdf", new byte[0]);
        ResponseStatusException emptyEx = assertThrows(ResponseStatusException.class, () -> UploadValidator.validate(emptyFile));
        assertEquals(HttpStatus.BAD_REQUEST, emptyEx.getStatusCode());

        MockMultipartFile validPdf = new MockMultipartFile("file", "../scope doc.pdf", "application/pdf", "hello".getBytes());
        UploadValidator.ValidatedFile validated = UploadValidator.validate(validPdf);
        assertEquals(".pdf", validated.extensionWithDot());
        assertEquals("scope_doc.pdf", validated.sanitizedName());
    }

    @Test
    @DisplayName("ApiRateLimitFilter classifies tiers and returns 429 + Retry-After headers when exceeded")
    void testApiRateLimitFilter() throws Exception {
        ApiRateLimitFilter filter = new ApiRateLimitFilter();

        assertEquals(ApiRateLimitFilter.Tier.AUTH, filter.classify("POST", "/api/auth/login", "application/json"));
        assertEquals(ApiRateLimitFilter.Tier.AUTH_REFRESH, filter.classify("POST", "/api/auth/refresh", "application/json"));
        assertEquals(ApiRateLimitFilter.Tier.WEBHOOK, filter.classify("POST", "/api/payments/cashfree/webhook", "application/json"));
        assertEquals(ApiRateLimitFilter.Tier.PAYMENT, filter.classify("POST", "/api/projects/7/payments/cashfree/order", "application/json"));
        assertEquals(ApiRateLimitFilter.Tier.PAYMENT, filter.classify("GET", "/api/projects/7/payments/12/receipt", null));
        assertEquals(ApiRateLimitFilter.Tier.UPLOAD, filter.classify("POST", "/api/projects/7/documents", "multipart/form-data; boundary=123"));
        assertEquals(ApiRateLimitFilter.Tier.UPLOAD, filter.classify("POST", "/api/tickets", "multipart/form-data; boundary=123"));
        assertEquals(ApiRateLimitFilter.Tier.WRITE, filter.classify("PATCH", "/api/admin/projects/7/status", "application/json"));
        assertEquals(ApiRateLimitFilter.Tier.READ, filter.classify("GET", "/api/projects", null));

        for (int i = 0; i < 20; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/auth/login");
            req.setServletPath("/api/auth/login");
            req.setRemoteAddr("10.0.0.5");
            MockHttpServletResponse res = new MockHttpServletResponse();
            filter.doFilter(req, res, new MockFilterChain());
            assertEquals(200, res.getStatus());
            assertEquals("20", res.getHeader("X-RateLimit-Limit"));
            assertEquals(String.valueOf(19 - i), res.getHeader("X-RateLimit-Remaining"));
        }

        MockHttpServletRequest blockedReq = new MockHttpServletRequest("POST", "/api/auth/login");
        blockedReq.setServletPath("/api/auth/login");
        blockedReq.setRemoteAddr("10.0.0.5");
        MockHttpServletResponse blockedRes = new MockHttpServletResponse();
        filter.doFilter(blockedReq, blockedRes, new MockFilterChain());

        assertEquals(429, blockedRes.getStatus());
        assertNotNull(blockedRes.getHeader("Retry-After"));
        assertEquals("0", blockedRes.getHeader("X-RateLimit-Remaining"));
        assertTrue(blockedRes.getContentAsString().contains("\"tier\":\"AUTH\""));

        // Exceeding PAYMENT tier from the same IP isolates by endpoint category and returns 429
        for (int i = 0; i < 25; i++) {
            MockHttpServletRequest payReq = new MockHttpServletRequest("POST", "/api/projects/1/payments/cashfree/order");
            payReq.setServletPath("/api/projects/1/payments/cashfree/order");
            payReq.setRemoteAddr("10.0.0.99");
            MockHttpServletResponse payRes = new MockHttpServletResponse();
            filter.doFilter(payReq, payRes, new MockFilterChain());
            assertEquals(200, payRes.getStatus());
        }
        MockHttpServletRequest payBlocked = new MockHttpServletRequest("POST", "/api/projects/1/payments/cashfree/order");
        payBlocked.setServletPath("/api/projects/1/payments/cashfree/order");
        payBlocked.setRemoteAddr("10.0.0.99");
        MockHttpServletResponse payBlockedRes = new MockHttpServletResponse();
        filter.doFilter(payBlocked, payBlockedRes, new MockFilterChain());
        assertEquals(429, payBlockedRes.getStatus());
        assertTrue(payBlockedRes.getContentAsString().contains("\"tier\":\"PAYMENT\""));
    }

    @Test
    @DisplayName("Log4j2 is active SLF4J binding and RequestLoggingFilter sets X-Request-Id and clears ThreadContext")
    void testLog4j2BindingAndRequestLoggingFilter() throws Exception {
        var slf4jFactory = org.slf4j.LoggerFactory.getILoggerFactory();
        assertTrue(
            slf4jFactory.getClass().getName().toLowerCase().contains("log4j"),
            "Expected Log4j2 SLF4J binding, found: " + slf4jFactory.getClass().getName()
        );

        RequestLoggingFilter filter = new RequestLoggingFilter();
        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/services");
        req.setServletPath("/api/services");
        req.setRequestURI("/api/services");
        MockHttpServletResponse res = new MockHttpServletResponse();

        filter.doFilter(req, res, new MockFilterChain());

        String reqId = res.getHeader("X-Request-Id");
        assertNotNull(reqId);
        assertFalse(reqId.isBlank());
        assertTrue(org.apache.logging.log4j.ThreadContext.isEmpty(), "ThreadContext must be cleared after request");
    }
}
