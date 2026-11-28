package com.voyagecraft.booking.dto;

import com.voyagecraft.booking.entity.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Email;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public class BookingDtos {

    public record CreateBookingRequest(
            @NotNull BookingType bookingType,
            UUID inventoryId,
            String inventoryType,
            List<UUID> unitIds,
            UUID packageId,
            @Min(1) int travelersCount,
            @NotBlank String paymentMethod,
            @NotBlank String idempotencyKey,
            boolean simulatePaymentFailure,
            List<String> passengerGenders,
            boolean familyBooking,
            List<String> seatLabels,
            TripType tripType,
            List<@Valid PassengerRequest> passengers,
            String promoCode,
            BigDecimal loyaltyRedemptionAmount,
            String maskedInstrument,
            String gatewayOrderId,
            String customerName,
            String customerPhone,
            UUID holdId,
            String mealPlan,
            String stayOptions,
            String specialRequests
    ) {
        public CreateBookingRequest(BookingType bookingType, UUID inventoryId, String inventoryType,
                                    List<UUID> unitIds, UUID packageId, int travelersCount,
                                    String paymentMethod, String idempotencyKey,
                                    boolean simulatePaymentFailure, List<String> passengerGenders,
                                    boolean familyBooking, List<String> seatLabels, TripType tripType,
                                    List<PassengerRequest> passengers, String promoCode,
                                    BigDecimal loyaltyRedemptionAmount, String maskedInstrument,
                                    String gatewayOrderId, String customerName, String customerPhone,
                                    UUID holdId) {
            this(bookingType, inventoryId, inventoryType, unitIds, packageId, travelersCount,
                    paymentMethod, idempotencyKey, simulatePaymentFailure, passengerGenders,
                    familyBooking, seatLabels, tripType, passengers, promoCode,
                    loyaltyRedemptionAmount, maskedInstrument, gatewayOrderId, customerName,
                    customerPhone, holdId, null, null, null);
        }

        public CreateBookingRequest(BookingType bookingType, UUID inventoryId, String inventoryType,
                                    List<UUID> unitIds, UUID packageId, int travelersCount,
                                    String paymentMethod, String idempotencyKey,
                                    boolean simulatePaymentFailure, List<String> passengerGenders,
                                    boolean familyBooking) {
            this(bookingType, inventoryId, inventoryType, unitIds, packageId, travelersCount,
                    paymentMethod, idempotencyKey, simulatePaymentFailure, passengerGenders,
                    familyBooking, null, TripType.ONE_WAY, null, null, null, null, null, null,
                    null, null, null, null, null);
        }
    }

    public record SeatHoldRequest(
            @NotNull UUID inventoryId,
            String inventoryType,
            List<UUID> unitIds,
            List<String> seatLabels,
            @Min(1) int unitsCount,
            List<String> passengerGenders,
            boolean familyBooking,
            List<@Valid PassengerRequest> passengers,
            String customerName,
            String customerPhone
    ) {}

    public record SeatHoldResponse(
            UUID holdId,
            String bookingReference,
            List<UUID> unitIds,
            BigDecimal totalAmount,
            OffsetDateTime expiresAt,
            List<java.util.Map<String, Object>> selectedSeats
    ) {}

    public record MultiLegBookingRequest(
            @NotEmpty List<@Valid MultiLegItemRequest> legs,
            @Min(1) int travelersCount,
            @NotBlank String paymentMethod,
            @NotBlank String idempotencyKey,
            List<String> passengerGenders,
            boolean familyBooking,
            List<@Valid PassengerRequest> passengers,
            TripType tripType,
            String promoCode,
            BigDecimal loyaltyRedemptionAmount,
            String maskedInstrument,
            String gatewayOrderId
    ) {
        public MultiLegBookingRequest(List<MultiLegItemRequest> legs, int travelersCount,
                                      String paymentMethod, String idempotencyKey,
                                      List<String> passengerGenders, boolean familyBooking) {
            this(legs, travelersCount, paymentMethod, idempotencyKey, passengerGenders,
                    familyBooking, null, TripType.MULTI_CITY, null, null, null, null);
        }
    }

    public record MultiLegItemRequest(
            @NotNull UUID inventoryId,
            String inventoryType,
            List<UUID> unitIds,
            List<String> seatLabels
    ) {}

    public record RescheduleRequest(
            @NotNull UUID inventoryId,
            String inventoryType,
            List<UUID> unitIds,
            List<String> seatLabels,
            List<String> passengerGenders,
            boolean familyBooking,
            String paymentMethod,
            String idempotencyKey
    ) {}

    public record CancellationPreviewResponse(
            UUID bookingId,
            int cancellationFeePercent,
            BigDecimal cancellationFee,
            BigDecimal refundAmount,
            OffsetDateTime departureTime
    ) {}

    public record PassengerRequest(
            @NotBlank String name,
            @Min(0) Integer age,
            String gender,
            String berthPreference
    ) {}

    public record AdminAssistedBookingRequest(
            UUID inventoryId,
            String inventoryType,
            UUID packageId,
            List<UUID> unitIds,
            List<String> seatLabels,
            @NotEmpty List<PassengerRequest> passengers,
            @NotBlank String customerName,
            @NotBlank @Email String customerEmail,
            String customerPhone,
            boolean familyBooking,
            String stayOptions,
            String mealPlan,
            String supportNote
    ) {}

    public record VerifyTicketRequest(
            String pnr,
            UUID bookingId,
            String qrData
    ) {}

    public record VerifyTicketResponse(
            boolean valid,
            String verdict,
            String message,
            String pnr,
            UUID bookingId,
            String mode,
            List<String> passengerNames,
            List<String> seats,
            String origin,
            String destination,
            OffsetDateTime departureTime,
            OffsetDateTime checkedInAt,
            String checkedInBy
    ) {}

    public record BookingResponse(
            UUID id,
            String bookingReference,
            UUID userId,
            BookingType bookingType,
            UUID packageId,
            int travelersCount,
            BigDecimal totalAmount,
            BigDecimal paidAmount,
            String currency,
            BookingStatus status,
            OffsetDateTime lockExpiresAt,
            OffsetDateTime createdAt,
            String customerName,
            String customerEmail,
            String customerPhone,
            String bookedByRole,
            UUID bookedByAdminId,
            String bookedByAdminEmail,
            String supportNote,
            String selectedSeatsJson,
            String seatPreferencesJson,
            UUID itineraryGroupId,
            TripType tripType,
            BigDecimal cancellationFee,
            BigDecimal refundAmount,
            String notificationError,
            List<BookingLegView> legs,
            List<SagaEventView> sagaTrail,
            OffsetDateTime checkedInAt,
            String checkedInBy
    ) {
        public BookingResponse(UUID id, String bookingReference, UUID userId, BookingType bookingType,
                               UUID packageId, int travelersCount, BigDecimal totalAmount, BigDecimal paidAmount,
                               String currency, BookingStatus status, OffsetDateTime lockExpiresAt,
                               OffsetDateTime createdAt, String customerName, String customerEmail,
                               String customerPhone, String bookedByRole, UUID bookedByAdminId,
                               String bookedByAdminEmail, String supportNote, String selectedSeatsJson,
                               String seatPreferencesJson, UUID itineraryGroupId, TripType tripType,
                               BigDecimal cancellationFee, BigDecimal refundAmount, String notificationError,
                               List<BookingLegView> legs, List<SagaEventView> sagaTrail) {
            this(id, bookingReference, userId, bookingType, packageId, travelersCount, totalAmount,
                    paidAmount, currency, status, lockExpiresAt, createdAt, customerName, customerEmail,
                    customerPhone, bookedByRole, bookedByAdminId, bookedByAdminEmail, supportNote,
                    selectedSeatsJson, seatPreferencesJson, itineraryGroupId, tripType, cancellationFee,
                    refundAmount, notificationError, legs, sagaTrail, null, null);
        }
    }

    public record BookingLegView(
            UUID id,
            UUID inventoryId,
            String inventoryType,
            List<UUID> unitIds,
            BigDecimal legAmount,
            UUID lockId,
            LegStatus legStatus
    ) {}

    public record SagaEventView(
            String stepName,
            SagaEventStatus eventStatus,
            OffsetDateTime createdAt
    ) {}

    // Feign DTOs
    public record InventoryReserveRequest(
            String bookingReference,
            UUID inventoryId,
            List<UUID> unitIds,
            int unitsCount,
            List<String> passengerGenders,
            boolean familyBooking
    ) {
        public InventoryReserveRequest(String bookingReference, UUID inventoryId, List<UUID> unitIds, int unitsCount) {
            this(bookingReference, inventoryId, unitIds, unitsCount, List.of(), false);
        }
    }

    public record InventoryUnitView(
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
            String genderRestriction,
            String occupantGender,
            String adjacentUnitLabel
    ) {}

    public record InventoryItemView(
            UUID id,
            String inventoryType,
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
            String status,
            java.util.Map<String, Object> modeDetails
    ) {}

    public record CustomerProfileResponse(
            UUID id,
            String fullName,
            String email,
            String phone,
            String role
    ) {}

    public record SendBookingNotificationRequest(
            UUID userId,
            String recipientEmail,
            String category,
            String title,
            String message
    ) {}

    public record InventoryReserveResponse(
            UUID lockId,
            UUID inventoryId,
            List<UUID> reservedUnitIds,
            BigDecimal totalAmount,
            OffsetDateTime expiresAt
    ) {}

    public record PackageLegItem(
            UUID inventoryId,
            String inventoryType,
            String legTitle
    ) {}

    public record PackageDetailsResponse(
            UUID id,
            String title,
            BigDecimal finalPrice,
            List<PackageLegItem> legs
    ) {}

    public record PaymentChargeRequest(
            UUID bookingId,
            UUID userId,
            String idempotencyKey,
            BigDecimal amount,
            String paymentMethod,
            boolean simulateFailure,
            String maskedInstrument,
            String gatewayOrderId,
            String promoCode,
            BigDecimal loyaltyRedemptionAmount
    ) {
        public PaymentChargeRequest(UUID bookingId, UUID userId, String idempotencyKey,
                                    BigDecimal amount, String paymentMethod, boolean simulateFailure) {
            this(bookingId, userId, idempotencyKey, amount, paymentMethod, simulateFailure,
                    null, null, null, null);
        }
    }

    public record PaymentChargeResponse(
            UUID id,
            String gatewayRef,
            String status,
            String failureReason,
            BigDecimal amount,
            BigDecimal promoDiscount,
            BigDecimal loyaltyRedeemed,
            BigDecimal loyaltyEarned
    ) {}
}