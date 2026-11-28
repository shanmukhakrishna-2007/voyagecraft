package com.voyagecraft.api_gateway.filter;

import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

/**
 * Global filter that adds security-related HTTP response headers to every
 * API response going through the gateway.
 *
 * These headers protect against common web vulnerabilities:
 * - XSS (Cross-Site Scripting)
 * - Clickjacking
 * - MIME-type sniffing
 * - Information leakage via Referer header
 *
 * @author Bhimavarapu Varshith Reddy
 */
@Component
public class SecurityHeadersFilter implements GlobalFilter, Ordered {

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        return chain.filter(exchange).then(Mono.fromRunnable(() -> {
            ServerHttpResponse response = exchange.getResponse();
            HttpHeaders headers = response.getHeaders();

            // Prevent MIME-type sniffing — stops browsers from interpreting
            // responses as a different content type than declared
            headers.addIfAbsent("X-Content-Type-Options", "nosniff");

            // Clickjacking protection — deny all iframe embedding of API responses
            headers.addIfAbsent("X-Frame-Options", "DENY");

            // Enable browser-side XSS filter and block rendering on detection
            headers.addIfAbsent("X-XSS-Protection", "1; mode=block");

            // Control information sent in the Referer header on cross-origin requests
            headers.addIfAbsent("Referrer-Policy", "strict-origin-when-cross-origin");

            // Restrict access to powerful browser APIs from API responses
            headers.addIfAbsent("Permissions-Policy",
                    "camera=(), microphone=(), geolocation=(), payment=()");

            // Prevent caching of authenticated API responses
            if (exchange.getRequest().getHeaders().containsKey(HttpHeaders.AUTHORIZATION)) {
                headers.addIfAbsent("Cache-Control", "no-store, no-cache, must-revalidate");
                headers.addIfAbsent("Pragma", "no-cache");
            }
        }));
    }

    @Override
    public int getOrder() {
        // Run after authentication filter (which is -1) but before response is sent
        return 0;
    }
}
