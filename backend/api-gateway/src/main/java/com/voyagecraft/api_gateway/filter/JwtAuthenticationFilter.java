package com.voyagecraft.api_gateway.filter;

import com.voyagecraft.api_gateway.security.JwtUtil;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Component
public class JwtAuthenticationFilter implements GlobalFilter, Ordered {

    private final JwtUtil jwtUtil;
    private final Map<String, WindowCounter> rateLimits = new ConcurrentHashMap<>();
    private static final int MAX_REQ_PER_MIN = 2000;

    private static final List<String> PUBLIC_PATHS = List.of(
            "/api/auth/login",
            "/api/auth/register",
            "/api/auth/refresh",
            "/api/auth/forgot-password",
            "/api/auth/reset-password",
            "/actuator/health",
            "/swagger-ui",
            "/v3/api-docs"
    );

    public JwtAuthenticationFilter(JwtUtil jwtUtil) {
        this.jwtUtil = jwtUtil;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        String path = request.getURI().getPath();
        HttpMethod method = request.getMethod();

        if (HttpMethod.OPTIONS.equals(method)) {
            return chain.filter(exchange);
        }

        // 1. Rate Limiting (100 req/min per client IP)
        String clientIp = request.getRemoteAddress() != null
                ? request.getRemoteAddress().getAddress().getHostAddress()
                : "unknown";
        if (isRateLimited(clientIp)) {
            exchange.getResponse().setStatusCode(HttpStatus.TOO_MANY_REQUESTS);
            return exchange.getResponse().setComplete();
        }

        // 2. Block internal service-to-service endpoints
        if (path.contains("/internal/")) {
            exchange.getResponse().setStatusCode(HttpStatus.FORBIDDEN);
            return exchange.getResponse().setComplete();
        }

        // 3. Public routes & public GET catalog browsing
        boolean isPublic = PUBLIC_PATHS.stream().anyMatch(path::startsWith)
                || (HttpMethod.GET.equals(method) && !path.contains("/admin") && (path.startsWith("/api/packages") || path.startsWith("/api/inventory")));

        String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (isPublic && (authHeader == null || !authHeader.startsWith("Bearer "))) {
            return chain.filter(exchange);
        }

        // 4. Validate JWT
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
            return exchange.getResponse().setComplete();
        }

        Claims claims;
        try {
            claims = jwtUtil.validateAndExtractClaims(authHeader.substring(7));
        } catch (JwtException | IllegalArgumentException ex) {
            exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
            return exchange.getResponse().setComplete();
        }

        String userId = claims.getSubject();
        String email = claims.get("email", String.class);
        String role = claims.get("role", String.class);
        boolean isPrivileged = "ADMIN".equals(role) || "SUPER_ADMIN".equals(role);

        // 5. Strict RBAC Enforcement
        if (path.startsWith("/api/superadmin") && !"SUPER_ADMIN".equals(role)) {
            exchange.getResponse().setStatusCode(HttpStatus.FORBIDDEN);
            return exchange.getResponse().setComplete();
        }
        if (path.startsWith("/api/admin") && !isPrivileged) {
            exchange.getResponse().setStatusCode(HttpStatus.FORBIDDEN);
            return exchange.getResponse().setComplete();
        }
        if (path.startsWith("/api/bookings/verify-ticket") && !isPrivileged) {
            exchange.getResponse().setStatusCode(HttpStatus.FORBIDDEN);
            return exchange.getResponse().setComplete();
        }
        boolean verifiedReviewPost = HttpMethod.POST.equals(method)
                && path.matches("/api/inventory/[^/]+/reviews");
        // Customers may submit reviews; all other inventory/package mutations are administrative.
        if (!HttpMethod.GET.equals(method)
                && (path.startsWith("/api/inventory") || path.startsWith("/api/packages"))
                && !isPrivileged && !verifiedReviewPost) {
            exchange.getResponse().setStatusCode(HttpStatus.FORBIDDEN);
            return exchange.getResponse().setComplete();
        }

        ServerHttpRequest mutated = request.mutate()
                .headers(headers -> {
                    headers.remove("X-User-Id");
                    headers.remove("X-User-Email");
                    headers.remove("X-User-Role");
                    if (userId != null) headers.add("X-User-Id", userId);
                    if (email != null) headers.add("X-User-Email", email);
                    if (role != null) headers.add("X-User-Role", role);
                })
                .build();

        return chain.filter(exchange.mutate().request(mutated).build());
    }

    private boolean isRateLimited(String key) {
        long now = System.currentTimeMillis();
        WindowCounter counter = rateLimits.compute(key, (k, existing) -> {
            if (existing == null || now - existing.windowStart > 60_000) {
                return new WindowCounter(now);
            }
            return existing;
        });
        return counter.count.incrementAndGet() > MAX_REQ_PER_MIN;
    }

    @Override
    public int getOrder() {
        return -1;
    }

    private static class WindowCounter {
        final long windowStart;
        final AtomicInteger count = new AtomicInteger(0);
        WindowCounter(long windowStart) { this.windowStart = windowStart; }
    }
}