package com.voyagecraft.inventory.dto;

import com.voyagecraft.inventory.entity.*;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public class InventoryDtos {

    public record InventoryItemResponse(
            UUID id,
            InventoryType inventoryType,
            String title,
            String operatorName,
            String origin,
            String destination,
            OffsetDateTime departureTime,
            OffsetDateTime arrivalTime,
            BigDecimal basePrice,
            BigDecimal effectivePrice,
            boolean surgeActive,
            int totalUnits,
            int availableUnits,
            InventoryStatus status,
            Map<String, Object> modeDetails
    ) {}

    public record InventoryUnitResponse(
            UUID id,
            String unitLabel,
            String unitTier,
            BigDecimal priceMultiplier,
            String status,
            String deck,
            Integer rowNumber,
            String colLetter,
            String seatType,
            String coachClass,
            BigDecimal extraFee,
            GenderRestriction genderRestriction,
            OccupantGender occupantGender,
            String adjacentUnitLabel
    ) {}

    public record CreateInventoryRequest(
            @NotNull InventoryType inventoryType,
            @NotBlank String title,
            @NotBlank String operatorName,
            String origin,
            @NotBlank String destination,
            OffsetDateTime departureTime,
            OffsetDateTime arrivalTime,
            @NotNull BigDecimal basePrice,
            @Min(1) int totalUnits,
            Map<String, Object> modeDetails,
            List<UnitInput> units
    ) {}

    public record UnitInput(
            @NotBlank String unitLabel,
            @NotBlank String unitTier,
            BigDecimal priceMultiplier,
            String deck,
            Integer rowNumber,
            String colLetter,
            String seatType,
            String coachClass,
            BigDecimal extraFee,
            GenderRestriction genderRestriction,
            String adjacentUnitLabel
    ) {
        public UnitInput(String unitLabel, String unitTier, BigDecimal priceMultiplier) {
            this(unitLabel, unitTier, priceMultiplier, null, null, null, null, null,
                    BigDecimal.ZERO, GenderRestriction.NONE, null);
        }
    }

    public record ReserveRequest(
            @NotBlank String bookingReference,
            @NotNull UUID inventoryId,
            List<UUID> unitIds,
            @Min(1) int unitsCount,
            List<String> passengerGenders,
            boolean familyBooking
    ) {
        public ReserveRequest(String bookingReference, UUID inventoryId, List<UUID> unitIds, int unitsCount) {
            this(bookingReference, inventoryId, unitIds, unitsCount, new ArrayList<>(), false);
        }
    }

    public record ReserveResponse(
            UUID lockId,
            UUID inventoryId,
            List<UUID> reservedUnitIds,
            BigDecimal totalAmount,
            OffsetDateTime expiresAt
    ) {}

    public record CapacityEvent(
            UUID inventoryId,
            InventoryType inventoryType,
            int availableUnits,
            InventoryStatus status
    ) {}

    public record ReleaseUnitsRequest(
            @NotBlank String bookingReference,
            List<UUID> unitIds
    ) {}

    public record ReleaseUnitsResponse(
            UUID inventoryId,
            int releasedCount,
            int availableUnits
    ) {}
}