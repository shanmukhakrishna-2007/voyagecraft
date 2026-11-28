package com.voyagecraft.admin.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public class AdminDtos {

    public record CreatePromoRequest(
            @NotBlank String code,
            @NotNull @DecimalMin("1.0") @DecimalMax("75.0") BigDecimal discountPct,
            @NotNull BigDecimal maxDiscountAmount,
            @NotNull OffsetDateTime validUntil,
            int usageLimit
    ) {}

    public record ResolveTicketRequest(
            @NotBlank String status,
            @NotBlank String resolutionNotes
    ) {}

    public record CreateAdminRequest(
            @NotBlank String fullName,
            @NotBlank @Email String email,
            @NotBlank @Size(min = 6) String tempPassword,
            String phone,
            String employeeId,
            String govIdType,
            String govIdNumber,
            String address,
            String emergencyContact,
            String joiningDate,
            String adminNotes
    ) {}

    public record AdminUserView(
            UUID id,
            String fullName,
            String email,
            String phone,
            String role,
            String status,
            String employeeId,
            String govIdType,
            String govIdNumber,
            String address,
            String emergencyContact,
            String joiningDate,
            String adminNotes
    ) {}

    public record OpsDashboardSummary(
            int totalInventoryItems,
            int lowCapacityAlerts,
            int totalPackages,
            int totalBookings,
            List<Object> recentBookings,
            List<Object> lowCapacityItems
    ) {}

    public record ServiceHealthView(
            String serviceName,
            int activeInstances,
            String status
    ) {}

    public record UpdateConfigRequest(
            @NotBlank String configKey,
            @NotBlank String configValue,
            String description
    ) {}

    public record BroadcastRequest(
            UUID userId,
            @NotBlank String category,
            @NotBlank String title,
            @NotBlank String message
    ) {}
}