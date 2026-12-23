package com.clientportal.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Deque;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;

/**
 * Tiered sliding-window rate limiter across all /api/** endpoints.
 * Protects auth, payments, uploads, webhooks, mutations, and reads against abuse and brute force.
 */
@Component
public class ApiRateLimitFilter extends OncePerRequestFilter {

    private static final Logger log = LogManager.getLogger(ApiRateLimitFilter.class);

    public enum Tier {
        AUTH(20, 60_000L),
        AUTH_REFRESH(30, 60_000L),
        PAYMENT(25, 60_000L),
        WEBHOOK(120, 60_000L),
        UPLOAD(25, 60_000L),
        WRITE(60, 60_000L),
        READ(240, 60_000L);

        final int limit;
        final long windowMs;

        Tier(int limit, long windowMs) {
            this.limit = limit;
            this.windowMs = windowMs;
        }
    }

    private final ConcurrentHashMap<String, Deque<Long>> buckets = new ConcurrentHashMap<>();

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String method = request.getMethod();
        if ("OPTIONS".equalsIgnoreCase(method)) {
            return true;
        }
        String path = resolvePath(request);
        return path.equals("/actuator/health") || !path.startsWith("/api");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain chain) throws ServletException, IOException {

        String path = resolvePath(request);
        String method = request.getMethod() != null ? request.getMethod().toUpperCase(Locale.ROOT) : "GET";
        Tier tier = classify(method, path, request.getContentType());
        String key = tier.name() + "|" + resolveClientKey(tier, request);

        long now = System.currentTimeMillis();
        long cutoff = now - tier.windowMs;
        Deque<Long> timestamps = buckets.computeIfAbsent(key, k -> new ConcurrentLinkedDeque<>());

        int remaining;
        long resetEpochSeconds;
        long retryAfterSeconds = 0;
        boolean blocked = false;

        synchronized (timestamps) {
            while (!timestamps.isEmpty() && timestamps.peekFirst() < cutoff) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= tier.limit) {
                blocked = true;
                long oldest = timestamps.peekFirst() != null ? timestamps.peekFirst() : now;
                retryAfterSeconds = Math.max(1L, (oldest + tier.windowMs - now + 999L) / 1000L);
                resetEpochSeconds = (oldest + tier.windowMs) / 1000L;
                remaining = 0;
            } else {
                timestamps.addLast(now);
                remaining = Math.max(0, tier.limit - timestamps.size());
                long oldest = timestamps.peekFirst() != null ? timestamps.peekFirst() : now;
                resetEpochSeconds = (oldest + tier.windowMs) / 1000L;
            }
        }

        response.setHeader("X-RateLimit-Limit", String.valueOf(tier.limit));
        response.setHeader("X-RateLimit-Remaining", String.valueOf(remaining));
        response.setHeader("X-RateLimit-Reset", String.valueOf(resetEpochSeconds));

        if (buckets.size() > 4000) {
            evictExpired(now);
        }

        if (blocked) {
            log.warn("Rate limit exceeded [tier={}, key={}, retryAfterSeconds={}]", tier.name(), key, retryAfterSeconds);
            response.setStatus(429);
            response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding("UTF-8");
            response.getWriter().write(
                "{\"status\":429,\"error\":\"Too Many Requests\",\"tier\":\"" + tier.name()
                    + "\",\"retryAfterSeconds\":" + retryAfterSeconds
                    + ",\"message\":\"Too many requests for this action. Please wait "
                    + retryAfterSeconds + " second" + (retryAfterSeconds == 1 ? "" : "s")
                    + " and try again.\"}"
            );
            return;
        }

        chain.doFilter(request, response);
    }

    public Tier classify(String method, String path, String contentType) {
        if ("POST".equals(method) && ("/api/auth/login".equals(path) || "/api/auth/register".equals(path))) {
            return Tier.AUTH;
        }
        if ("POST".equals(method) && "/api/auth/refresh".equals(path)) {
            return Tier.AUTH_REFRESH;
        }
        if ("/api/payments/cashfree/webhook".equals(path)) {
            return Tier.WEBHOOK;
        }
        if (path.contains("/payments/cashfree/")
                || path.matches("^/api/projects/[^/]+/payments/[^/]+/receipt/?$")
                || ("POST".equals(method) && path.matches("^/api/projects/[^/]+/payments/?$"))) {
            return Tier.PAYMENT;
        }
        if ("POST".equals(method) && (
                path.matches("^/api/projects/[^/]+/documents/?$")
                || (path.startsWith("/api/tickets") && contentType != null
                    && contentType.toLowerCase(Locale.ROOT).startsWith("multipart/form-data")))) {
            return Tier.UPLOAD;
        }
        if ("GET".equals(method) || "HEAD".equals(method)) {
            return Tier.READ;
        }
        return Tier.WRITE;
    }

    private String resolveClientKey(Tier tier, HttpServletRequest request) {
        String ip = extractClientIp(request);
        if (tier == Tier.AUTH || tier == Tier.WEBHOOK) {
            return ip;
        }
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && auth.getName() != null && !"anonymousUser".equals(auth.getName())) {
            return auth.getName().toLowerCase(Locale.ROOT) + "|" + ip;
        }
        return ip;
    }

    private String resolvePath(HttpServletRequest request) {
        String path = request.getServletPath();
        if (path == null || path.isEmpty()) {
            path = request.getRequestURI();
        }
        return path != null ? path : "";
    }

    private String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String first = forwarded.split(",")[0].trim();
            if (!first.isBlank()) {
                return first;
            }
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }

    private void evictExpired(long now) {
        buckets.entrySet().removeIf(entry -> {
            Deque<Long> d = entry.getValue();
            Long latest = d.peekLast();
            return d.isEmpty() || latest == null || latest < (now - 120_000L);
        });
    }
}
