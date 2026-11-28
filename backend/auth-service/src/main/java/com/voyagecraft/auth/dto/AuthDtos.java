package com.voyagecraft.auth.dto;

import com.voyagecraft.auth.entity.AccountStatus;
import com.voyagecraft.auth.entity.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Pattern;

import java.util.UUID;

public class AuthDtos {

    public record RegisterRequest(
            @NotBlank String fullName,
            @NotBlank @Email String email,
            @NotBlank @Size(min = 8) String password,
            String phone
    ) {}

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record RefreshRequest(
            @NotBlank String refreshToken
    ) {}

    public record CreateAdminRequest(
            @NotBlank String fullName,
            @NotBlank @Email String email,
            @NotBlank @Size(min = 8) String tempPassword,
            String phone
    ) {}

    public record AuthResponse(
            String accessToken,
            String refreshToken,
            UUID userId,
            String fullName,
            String email,
            Role role,
            boolean mustChangePassword
    ) {}

    public record UserSummaryResponse(
            UUID id,
            String fullName,
            String email,
            String phone,
            Role role,
            AccountStatus status
    ) {}

    public record CustomerLookupResponse(
            UUID id,
            String fullName,
            String email,
            String phone,
            Role role
    ) {}

    public record UserProfileResponse(
            UUID id,
            String fullName,
            String email,
            String phone,
            Role role
    ) {}

    public record ProfileUpdateRequest(
            @Size(max = 120) String fullName,
            @Size(max = 20) String phone,
            String currentPassword,
            @Pattern(regexp = "^$|.{8,72}") String newPassword
    ) {}

    public record SavedTravelerRequest(
            @NotBlank @Size(max = 120) String fullName,
            @NotBlank @Email @Size(max = 180) String email,
            @Size(max = 20) String phone,
            @Size(max = 40) String relationship
    ) {}

    public record SavedTravelerResponse(
            UUID id,
            String fullName,
            String email,
            String phone,
            String relationship
    ) {}

    public record ForgotPasswordRequest(
            @NotBlank @Email String email
    ) {}

    public record ResetPasswordRequest(
            @NotBlank @Email String email,
            @NotBlank @Pattern(regexp = "\\d{6}") String code,
            @NotBlank @Size(min = 8) String newPassword
    ) {}

    public record MessageResponse(String message) {}
}