package com.voyagecraft.pkg.dto;

import com.voyagecraft.pkg.entity.PackageStatus;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public class PackageDtos {

    public record InventorySnapshot(
            UUID id,
            String inventoryType,
            String title,
            BigDecimal basePrice,
            int availableUnits,
            String status
    ) {}

    public record PlaceImageItem(
            String placeName,
            String imageUrl,
            String caption
    ) {}

    public record PackageLegResponse(
            UUID id,
            int legOrder,
            UUID inventoryId,
            String inventoryType,
            String legTitle,
            String placeName,
            String placeImageUrl,
            String notes,
            Integer liveAvailableUnits
    ) {}

    public record PackageResponse(
            UUID id,
            String slug,
            String title,
            String destination,
            String summary,
            String coverImageUrl,
            List<PlaceImageItem> placeGallery,
            int durationDays,
            BigDecimal basePrice,
            BigDecimal discountPct,
            BigDecimal finalPrice,
            int maxCapacity,
            int bookedCount,
            int remainingSlots,
            String promoBadge,
            PackageStatus status,
            List<PackageLegResponse> legs
    ) {}

    public record LegInput(
            @Min(1) int legOrder,
            @NotNull UUID inventoryId,
            @NotBlank String inventoryType,
            @NotBlank String legTitle,
            String placeName,
            String placeImageUrl,
            String notes
    ) {}

    public record CreatePackageRequest(
            @NotBlank String slug,
            @NotBlank String title,
            @NotBlank String destination,
            @NotBlank String summary,
            String coverImageUrl,
            List<PlaceImageItem> placeGallery,
            @Min(1) int durationDays,
            @NotNull BigDecimal basePrice,
            BigDecimal discountPct,
            @Min(1) int maxCapacity,
            UUID campaignId,
            @NotEmpty List<LegInput> legs
    ) {}
}