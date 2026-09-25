package com.voyagecraft.auth_service.controller;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import com.voyagecraft.auth_service.dto.AdminCreateRequest;
import com.voyagecraft.auth_service.dto.AuthResponse;
import com.voyagecraft.auth_service.dto.LoginRequest;
import com.voyagecraft.auth_service.dto.RegisterRequest;
import com.voyagecraft.auth_service.entity.User;
import com.voyagecraft.auth_service.service.AuthService;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    // ============================
    // REGISTER
    // ============================

    @PostMapping("/register")
    public ResponseEntity<User> register(
            @Valid @RequestBody RegisterRequest request) {

        User user = authService.register(request);

        // Never return password in API response
        user.setPassword(null);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(user);
    }

    // ============================
    // LOGIN
    // ============================

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(
            @Valid @RequestBody LoginRequest request) {

        AuthResponse response = authService.login(request);

        return ResponseEntity.ok(response);
    }

    // ============================
    // CURRENT USER
    // ============================

    @GetMapping("/me")
    public ResponseEntity<User> getCurrentUser() {

        Authentication authentication =
                SecurityContextHolder
                        .getContext()
                        .getAuthentication();

        String email = authentication.getName();

        User user = authService.getUserByEmail(email);

        // Never return password
        user.setPassword(null);

        return ResponseEntity.ok(user);
    }

    // ============================
    // BOOTSTRAP ADMIN
    // ============================

    @PostMapping("/bootstrap-admin")
    public ResponseEntity<User> createAdmin(
            @Valid @RequestBody AdminCreateRequest request) {

        User admin = authService.createAdmin(request);

        // Never return password
        admin.setPassword(null);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(admin);
    }
}