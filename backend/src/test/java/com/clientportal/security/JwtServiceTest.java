package com.clientportal.security;

import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {

    private static final String TEST_SECRET = "super-secret-jwt-signing-key-that-is-at-least-32-bytes-long!";
    private JwtService jwtService;

    @BeforeEach
    void setUp() {
        jwtService = new JwtService(TEST_SECRET, 60);
    }

    @Test
    @DisplayName("Should create and parse valid JWT for client")
    void testCreateAndParseClientToken() {
        String token = jwtService.create("client@example.com", "CLIENT");
        assertNotNull(token);
        assertFalse(token.isBlank());

        Claims claims = jwtService.parse(token);
        assertEquals("client@example.com", claims.getSubject());
        assertEquals("CLIENT", claims.get("role", String.class));
        assertNotNull(claims.getExpiration());
        assertTrue(claims.getExpiration().after(new java.util.Date()));
    }

    @Test
    @DisplayName("Should create and parse valid JWT for admin")
    void testCreateAndParseAdminToken() {
        String token = jwtService.create("admin@example.com", "ADMIN");
        Claims claims = jwtService.parse(token);

        assertEquals("admin@example.com", claims.getSubject());
        assertEquals("ADMIN", claims.get("role", String.class));
    }

    @Test
    @DisplayName("Should reject short secret key on initialization")
    void testRejectShortSecret() {
        assertThrows(IllegalArgumentException.class, () -> new JwtService("short-secret", 60));
    }
}
