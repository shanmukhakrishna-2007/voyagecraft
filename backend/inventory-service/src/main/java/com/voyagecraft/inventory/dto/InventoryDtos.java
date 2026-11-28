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
            Map<String, Object> modeDetails,
            int surgePct,
            String demandBadge,
            String operationalStatus,
            Integer delayMinutes,
            String advisoryNote,
            String metadataJson
    ) {
        public InventoryItemResponse(UUID id, InventoryType inventoryType, String title, String operatorName,
                                     String origin, String destination, OffsetDateTime departureTime,
                                     OffsetDateTime arrivalTime, BigDecimal basePrice, BigDecimal effectivePrice,
                                     boolean surgeActive, int totalUnits, int availableUnits,
                                     InventoryStatus status, Map<String, Object> modeDetails) {
            this(id, inventoryType, title, operatorName, origin, destination, departureTime, arrivalTime,
                    basePrice, effectivePrice, surgeActive, totalUnits, availableUnits, status, modeDetails,
                    0, "NORMAL", "ON_TIME", null, null, null);
        }
    }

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
            String adjacentUnitLabel,
            String coachCode,
            boolean exitRow
    ) {
        public InventoryUnitResponse(UUID id, String unitLabel, String unitTier, BigDecimal priceMultiplier,
                                     String status, String deck, Integer rowNumber, String colLetter,
                                     String seatType, String coachClass, BigDecimal extraFee,
                                     GenderRestriction genderRestriction, OccupantGender occupantGender,
                                     String adjacentUnitLabel) {
            this(id, unitLabel, unitTier, priceMultiplier, status, deck, rowNumber, colLetter, seatType,
                    coachClass, extraFee, genderRestriction, occupantGender, adjacentUnitLabel, null, false);
        }
    }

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
            List<UnitInput> units,
            String layoutTemplate,
            String metadataJson
    ) {
        public CreateInventoryRequest(InventoryType inventoryType, String title, String operatorName,
                                      String origin, String destination, OffsetDateTime departureTime,
                                      OffsetDateTime arrivalTime, BigDecimal basePrice, int totalUnits,
                                      Map<String, Object> modeDetails, List<UnitInput> units) {
            this(inventoryType, title, operatorName, origin, destination, departureTime, arrivalTime,
                    basePrice, totalUnits, modeDetails, units, null, null);
        }
    }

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
            String adjacentUnitLabel,
            String coachCode,
            Boolean exitRow
    ) {
        public UnitInput(String unitLabel, String unitTier, BigDecimal priceMultiplier, String deck,
                         Integer rowNumber, String colLetter, String seatType, String coachClass,
                         BigDecimal extraFee, GenderRestriction genderRestriction, String adjacentUnitLabel) {
            this(unitLabel, unitTier, priceMultiplier, deck, rowNumber, colLetter, seatType, coachClass,
                    extraFee, genderRestriction, adjacentUnitLabel, null, false);
        }

        public UnitInput(String unitLabel, String unitTier, BigDecimal priceMultiplier) {
            this(unitLabel, unitTier, priceMultiplier, null, null, null, null, null,
                    BigDecimal.ZERO, GenderRestriction.NONE, null, null, false);
        }
    }

    public record UpdateOperationalStatusRequest(
            String operationalStatus,
            Integer delayMinutes,
            String advisoryNote
    ) {}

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