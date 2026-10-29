package com.clientportal.service;

import com.clientportal.entity.Client;
import com.clientportal.entity.Project;
import com.clientportal.repository.ClientRepository;
import com.clientportal.repository.ProjectRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AccessServiceTest {

    @Mock
    private ProjectRepository projectRepository;

    @Mock
    private ClientRepository clientRepository;

    private AccessService accessService;

    @BeforeEach
    void setUp() {
        accessService = new AccessService(projectRepository, clientRepository);
    }

    @Test
    @DisplayName("Should identify ADMIN authority correctly")
    void testIsAdmin() {
        Authentication adminAuth = new UsernamePasswordAuthenticationToken(
                "admin@example.com", null, List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))
        );
        Authentication clientAuth = new UsernamePasswordAuthenticationToken(
                "client@example.com", null, List.of(new SimpleGrantedAuthority("ROLE_CLIENT"))
        );

        assertTrue(accessService.isAdmin(adminAuth));
        assertFalse(accessService.isAdmin(clientAuth));
        assertFalse(accessService.isAdmin(null));
    }

    @Test
    @DisplayName("Should retrieve clientId for authenticated client")
    void testClientIdSuccess() {
        Authentication clientAuth = new UsernamePasswordAuthenticationToken(
                "client@example.com", null, List.of(new SimpleGrantedAuthority("ROLE_CLIENT"))
        );

        Client client = new Client();
        client.setEmail("client@example.com");
        // Simulate client ID
        setClientId(client, 42L);

        when(clientRepository.findByEmailIgnoreCase("client@example.com")).thenReturn(Optional.of(client));

        Long clientId = accessService.clientId(clientAuth);
        assertEquals(42L, clientId);
    }

    @Test
    @DisplayName("Should throw 401 when client account not found")
    void testClientIdNotFound() {
        Authentication clientAuth = new UsernamePasswordAuthenticationToken(
                "unknown@example.com", null, List.of(new SimpleGrantedAuthority("ROLE_CLIENT"))
        );

        when(clientRepository.findByEmailIgnoreCase("unknown@example.com")).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> accessService.clientId(clientAuth));
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatusCode());
    }

    @Test
    @DisplayName("Admin can access any project regardless of owner")
    void testAdminProjectAccess() {
        Authentication adminAuth = new UsernamePasswordAuthenticationToken(
                "admin@example.com", null, List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))
        );

        Project project = new Project();
        project.setProjectName("Enterprise System");

        when(projectRepository.findWithClientAndServiceById(100L)).thenReturn(Optional.of(project));

        Project result = accessService.projectForUser(100L, adminAuth);
        assertNotNull(result);
        assertEquals("Enterprise System", result.getProjectName());
        verify(projectRepository, never()).findWithClientAndServiceByIdAndClientId(anyLong(), anyLong());
    }

    @Test
    @DisplayName("Client cannot access another client's project (prevents IDOR)")
    void testClientIsolation() {
        Authentication clientAuth = new UsernamePasswordAuthenticationToken(
                "victim@example.com", null, List.of(new SimpleGrantedAuthority("ROLE_CLIENT"))
        );

        Client client = new Client();
        client.setEmail("victim@example.com");
        setClientId(client, 10L);

        when(clientRepository.findByEmailIgnoreCase("victim@example.com")).thenReturn(Optional.of(client));
        when(projectRepository.findWithClientAndServiceByIdAndClientId(999L, 10L)).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> accessService.projectForUser(999L, clientAuth));
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    private void setClientId(Client client, Long id) {
        try {
            var field = Client.class.getDeclaredField("clientId");
            field.setAccessible(true);
            field.set(client, id);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }
}
