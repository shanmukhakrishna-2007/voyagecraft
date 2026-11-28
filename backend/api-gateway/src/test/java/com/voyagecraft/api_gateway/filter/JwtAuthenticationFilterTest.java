package com.voyagecraft.api_gateway.filter;

import com.voyagecraft.api_gateway.security.JwtUtil;
import org.junit.jupiter.api.Test;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.http.HttpStatus;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

class JwtAuthenticationFilterTest {

    @Test
    void passwordRecoveryRoutesArePublicButProfileRemainsProtected() {
        JwtUtil jwtUtil = mock(JwtUtil.class);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(jwtUtil);

        for (String path : List.of("/api/auth/forgot-password", "/api/auth/reset-password")) {
            MockServerWebExchange exchange = MockServerWebExchange.from(
                    MockServerHttpRequest.post(path).build()
            );
            AtomicBoolean chainInvoked = new AtomicBoolean();
            GatewayFilterChain chain = request -> {
                chainInvoked.set(true);
                return Mono.empty();
            };

            filter.filter(exchange, chain).block();

            assertTrue(chainInvoked.get(), path + " should reach auth-service");
            verifyNoInteractions(jwtUtil);
        }

        MockServerWebExchange protectedExchange = MockServerWebExchange.from(
                MockServerHttpRequest.get("/api/auth/profile").build()
        );
        filter.filter(protectedExchange, request -> Mono.empty()).block();

        assertEquals(HttpStatus.UNAUTHORIZED, protectedExchange.getResponse().getStatusCode());
        verifyNoInteractions(jwtUtil);
    }
}
