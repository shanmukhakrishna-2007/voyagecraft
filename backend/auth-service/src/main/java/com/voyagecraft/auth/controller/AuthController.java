package com.voyagecraft.auth.controller;

import com.voyagecraft.auth.dto.AuthDtos.*;
import com.voyagecraft.auth.entity.AccountStatus;
import com.voyagecraft.auth.service.AccountService;
import com.voyagecraft.auth.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final AccountService accountService;

    public AuthController(AuthService authService, AccountService accountService) {
        this.authService = authService;
        this.accountService = accountService;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.registerCustomer(request);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @PostMapping("/refresh")
    public AuthResponse refresh(@Valid @RequestBody RefreshRequest request) {
        return authService.refresh(request);
    }

    @GetMapping("/me")
    public UserSummaryResponse me(@RequestHeader("X-User-Id") UUID userId) {
        return authService.getProfile(userId);
    }

    @GetMapping("/profile")
    public UserProfileResponse profile(@RequestHeader("X-User-Id") UUID userId) {
        return accountService.getProfile(userId);
    }

    @PutMapping("/profile")
    public UserProfileResponse updateProfile(@RequestHeader("X-User-Id") UUID userId,
                                             @Valid @RequestBody ProfileUpdateRequest request) {
        return accountService.updateProfile(userId, request);
    }

    @GetMapping("/travelers")
    public List<SavedTravelerResponse> travelers(@RequestHeader("X-User-Id") UUID userId) {
        return accountService.listTravelers(userId);
    }

    @PostMapping("/travelers")
    @ResponseStatus(HttpStatus.CREATED)
    public SavedTravelerResponse addTraveler(@RequestHeader("X-User-Id") UUID userId,
                                             @Valid @RequestBody SavedTravelerRequest request) {
        return accountService.createTraveler(userId, request);
    }

    @DeleteMapping("/travelers/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTraveler(@RequestHeader("X-User-Id") UUID userId, @PathVariable UUID id) {
        accountService.deleteTraveler(userId, id);
    }

    @PostMapping("/forgot-password")
    public MessageResponse forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        return accountService.requestPasswordReset(request);
    }

    @PostMapping("/reset-password")
    public MessageResponse resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        return accountService.resetPassword(request);
    }

    // Internal endpoints (blocked at API Gateway, called only by superadmin-service)
    @PostMapping("/internal/admins")
    @ResponseStatus(HttpStatus.CREATED)
    public UserSummaryResponse createAdmin(@Valid @RequestBody CreateAdminRequest request) {
        return authService.createAdminInternal(request);
    }

    @GetMapping("/internal/admins")
    public List<UserSummaryResponse> listAdmins() {
        return authService.listAdminsInternal();
    }

    @PatchMapping("/internal/admins/{id}/status")
    public UserSummaryResponse updateAdminStatus(@PathVariable UUID id,
                                                 @RequestParam AccountStatus status) {
        return authService.updateAdminStatusInternal(id, status);
    }
}