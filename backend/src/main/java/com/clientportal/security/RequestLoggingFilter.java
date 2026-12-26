package com.clientportal.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.apache.logging.log4j.ThreadContext;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

/**
 * Populates a per-request Log4j2 ThreadContext correlation ID and logs HTTP request metrics cleanly.
 */
@Component
public class RequestLoggingFilter extends OncePerRequestFilter {

    private static final Logger log = LogManager.getLogger(RequestLoggingFilter.class);

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getServletPath();
        return "/actuator/health".equals(path) || "OPTIONS".equalsIgnoreCase(request.getMethod());
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain chain) throws ServletException, IOException {

        String incomingId = request.getHeader("X-Request-Id");
        String requestId = (incomingId != null && incomingId.matches("^[a-zA-Z0-9_-]{6,36}$"))
            ? incomingId
            : UUID.randomUUID().toString().replace("-", "").substring(0, 12);

        ThreadContext.put("requestId", requestId);
        response.setHeader("X-Request-Id", requestId);
        long startNanos = System.nanoTime();

        try {
            chain.doFilter(request, response);
        } finally {
            long durationMs = (System.nanoTime() - startNanos) / 1_000_000L;
            String method = request.getMethod();
            String path = request.getRequestURI();
            int status = response.getStatus();
            String ip = extractClientIp(request);
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            String user = (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getName()))
                ? auth.getName()
                : "anonymous";

            if (status >= 500) {
                log.error("{} {} status={} durationMs={} ip={} user={}", method, path, status, durationMs, ip, user);
            } else if (status >= 400) {
                log.warn("{} {} status={} durationMs={} ip={} user={}", method, path, status, durationMs, ip, user);
            } else {
                log.info("{} {} status={} durationMs={} ip={} user={}", method, path, status, durationMs, ip, user);
            }
            ThreadContext.clearMap();
        }
    }

    private String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }
}
