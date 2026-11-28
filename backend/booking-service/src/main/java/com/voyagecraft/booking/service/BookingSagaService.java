package com.voyagecraft.booking.service;

import com.voyagecraft.booking.client.InventoryClient;
import com.voyagecraft.booking.client.PackageClient;
import com.voyagecraft.booking.client.PaymentClient;
import com.voyagecraft.booking.client.AuthClient;
import com.voyagecraft.booking.client.NotificationClient;
import com.voyagecraft.booking.dto.BookingDtos.*;
import com.voyagecraft.booking.entity.*;
import com.voyagecraft.booking.repository.*;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import feign.FeignException;
import org.springframework.http.HttpStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.*;

@Service
public class BookingSagaService {
    private static final Logger log = LoggerFactory.getLogger(BookingSagaService.class);

    private final BookingRepository bookingRepo;
    private final BookingLegRepository legRepo;
    private final SagaEventRepository sagaRepo;
    private final InventoryClient inventoryClient;
    private final PackageClient packageClient;
    private final PaymentClient paymentClient;
    private final AuthClient authClient;
    private final NotificationClient notificationClient;
    private final BookingSseService sseService;
    private final ObjectMapper objectMapper;

    public BookingSagaService(BookingRepository bookingRepo,
                              BookingLegRepository legRepo,
                              SagaEventRepository sagaRepo,
                              InventoryClient inventoryClient,
                              PackageClient packageClient,
                              PaymentClient paymentClient,
                              AuthClient authClient,
                              NotificationClient notificationClient,
                              BookingSseService sseService,
                              ObjectMapper objectMapper) {
        this.bookingRepo = bookingRepo;
        this.legRepo = legRepo;
        this.sagaRepo = sagaRepo;
        this.inventoryClient = inventoryClient;
        this.packageClient = packageClient;
        this.paymentClient = paymentClient;
        this.authClient = authClient;
        this.notificationClient = notificationClient;
        this.sseService = sseService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public BookingResponse executeBookingSaga(UUID userId, CreateBookingRequest req) {
        return executeBookingSaga(userId, null, req);
    }

    @Transactional
    public BookingResponse executeBookingSaga(UUID userId, String email, CreateBookingRequest req) {
        List<String> passengerGenders = resolvePassengerGenders(req.passengerGenders(), req.passengers());
        validatePassengerCount(req.passengers(), req.travelersCount());
        boolean usesHold = req.holdId() != null;
        Booking booking;
        String ref;
        List<BookingLeg> reservedLegs = new ArrayList<>();
        if (usesHold) {
            booking = bookingRepo.findById(req.holdId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Seat hold not found"));
            if (!Objects.equals(booking.getUserId(), userId)
                    || booking.getStatus() != BookingStatus.SEATS_RESERVED
                    || booking.getLockExpiresAt() == null
                    || !booking.getLockExpiresAt().isAfter(OffsetDateTime.now())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Seat hold is expired or unavailable");
            }
            if (req.bookingType() != BookingType.DIRECT_INVENTORY || req.inventoryId() == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Seat holds require direct inventory bookings");
            }
            reservedLegs.addAll(legRepo.findByBookingId(booking.getId()));
            if (reservedLegs.size() != 1 || !reservedLegs.get(0).getInventoryId().equals(req.inventoryId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Seat hold does not match the selected inventory");
            }
            ref = booking.getBookingReference();
            booking.setCustomerName(req.customerName());
            booking.setCustomerPhone(req.customerPhone());
        } else {
            ref = "VC-2026-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
            booking = new Booking();
            booking.setBookingReference(ref);
            booking.setUserId(userId);
            booking.setBookedByRole("CUSTOMER");
            booking.setCustomerEmail(email);
            booking.setCustomerName(req.customerName());
            booking.setCustomerPhone(req.customerPhone());
            populateCustomerProfile(booking, email);
            booking.setItineraryGroupId(UUID.randomUUID());
            booking.setTripType(req.tripType());
            booking.setBookingType(req.bookingType());
            booking.setPackageId(req.packageId());
            booking.setTravelersCount(req.travelersCount());
            booking.setTotalAmount(BigDecimal.ZERO);
            booking.setStatus(BookingStatus.PENDING);
            booking = bookingRepo.save(booking);
        }

        boolean packageQuotaReserved = false;
        boolean paymentProcessed = false;
        String notificationError = null;

        try {
            // STEP 1: Reserve Inventory (Single item or all Package legs)
            BigDecimal computedTotal = BigDecimal.ZERO;
            OffsetDateTime earliestExpiry = null;

            if (req.bookingType() == BookingType.DIRECT_INVENTORY) {
                if (req.inventoryId() == null) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "inventoryId is required for DIRECT_INVENTORY");
                }
                if (usesHold) {
                    if (reservedLegs.get(0).getUnitIds().length != req.travelersCount()) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Seat hold count does not match travelersCount");
                    }
                    computedTotal = booking.getTotalAmount();
                    earliestExpiry = booking.getLockExpiresAt();
                } else {
                    List<UUID> selectedIds = req.unitIds();
                    if (req.seatLabels() != null && !req.seatLabels().isEmpty()) {
                        if (selectedIds != null && !selectedIds.isEmpty()) {
                            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Provide unitIds or seatLabels, not both");
                        }
                        selectedIds = resolveSeatLabels(req.inventoryId(), req.seatLabels());
                    }
                    InventoryReserveResponse res = inventoryClient.reserve(
                            new InventoryReserveRequest(ref, req.inventoryId(), selectedIds, req.travelersCount(),
                                    passengerGenders, req.familyBooking())
                    );
                    BookingLeg leg = saveLeg(booking, req.inventoryId(), req.inventoryType(), res);
                    reservedLegs.add(leg);
                    booking.setSelectedSeatsJson(toJson(selectedSeatDetails(req.inventoryId(), res.reservedUnitIds())));
                    computedTotal = res.totalAmount();
                    earliestExpiry = res.expiresAt();
                }
            } else {
                if (req.packageId() == null) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "packageId is required for CURATED_PACKAGE");
                }

                PackageDetailsResponse pkg = packageClient.getPackage(req.packageId());
                packageClient.reserveQuota(req.packageId(), req.travelersCount());
                packageQuotaReserved = true;

                for (PackageLegItem pkgLeg : pkg.legs()) {
                    InventoryReserveResponse res = inventoryClient.reserve(
                            new InventoryReserveRequest(ref, pkgLeg.inventoryId(), null, req.travelersCount(),
                                    passengerGenders, req.familyBooking())
                    );
                    reservedLegs.add(saveLeg(booking, pkgLeg.inventoryId(), pkgLeg.inventoryType(), res));
                    earliestExpiry = earliestExpiry == null || res.expiresAt().isBefore(earliestExpiry)
                            ? res.expiresAt() : earliestExpiry;
                }
                computedTotal = pkg.finalPrice().multiply(BigDecimal.valueOf(req.travelersCount()));
            }

            booking.setTotalAmount(computedTotal);
            if (booking.getSelectedSeatsJson() == null) {
                List<Map<String, Object>> selectedSeats = new ArrayList<>();
                for (BookingLeg leg : reservedLegs) {
                    selectedSeats.addAll(selectedSeatDetails(leg.getInventoryId(), List.of(leg.getUnitIds())));
                }
                booking.setSelectedSeatsJson(toJson(selectedSeats));
            }
            if (!usesHold || req.passengers() != null) {
                Map<String, Object> preferences = new LinkedHashMap<>();
                preferences.put("passengers", req.passengers() == null ? List.of() : req.passengers());
                preferences.put("passengerGenders", passengerGenders);
                preferences.put("familyBooking", req.familyBooking());
                if (req.mealPlan() != null && !req.mealPlan().isBlank()) preferences.put("mealPlan", req.mealPlan());
                if (req.stayOptions() != null && !req.stayOptions().isBlank()) preferences.put("stayOptions", req.stayOptions());
                if (req.specialRequests() != null && !req.specialRequests().isBlank()) preferences.put("specialRequests", req.specialRequests());
                booking.setSeatPreferencesJson(toJson(preferences));
            }
            booking.setLockExpiresAt(earliestExpiry);
            booking.setStatus(BookingStatus.SEATS_RESERVED);
            bookingRepo.save(booking);
            recordSaga(booking, "RESERVE_INVENTORY", SagaEventStatus.SUCCESS, Map.of("legs", reservedLegs.size()));
            sseService.pushStatus(booking.getId(), BookingStatus.SEATS_RESERVED, "Seats locked for 10 minutes");

            // STEP 2: Process Payment
            booking.setStatus(BookingStatus.PAYMENT_PENDING);
            bookingRepo.save(booking);

            PaymentChargeResponse payRes = paymentClient.charge(new PaymentChargeRequest(
                    booking.getId(), userId, req.idempotencyKey(),
                    computedTotal, req.paymentMethod(), req.simulatePaymentFailure(),
                    req.maskedInstrument(), req.gatewayOrderId(), req.promoCode(), req.loyaltyRedemptionAmount()
            ));

            if (!"SUCCESS".equals(payRes.status())) {
                throw new IllegalStateException(payRes.failureReason() != null ? payRes.failureReason() : "Payment failed");
            }
            paymentProcessed = true;
            booking.setPaidAmount(payRes.amount() != null ? payRes.amount() : computedTotal);
            bookingRepo.save(booking);
            recordSaga(booking, "PROCESS_PAYMENT", SagaEventStatus.SUCCESS, Map.of("gatewayRef", payRes.gatewayRef()));

            // STEP 3: Confirm Inventory Locks
            for (BookingLeg leg : reservedLegs) {
                inventoryClient.confirm(leg.getLockId());
                leg.setLegStatus(LegStatus.CONFIRMED);
                legRepo.save(leg);
            }

            booking.setStatus(BookingStatus.CONFIRMED);
            bookingRepo.save(booking);
            recordSaga(booking, "CONFIRM_BOOKING", SagaEventStatus.SUCCESS, Map.of("ref", ref));
            sseService.pushStatus(booking.getId(), BookingStatus.CONFIRMED, "Booking confirmed!");
            if (booking.getCustomerEmail() != null && !booking.getCustomerEmail().isBlank()) {
                try {
                    notificationClient.send(new SendBookingNotificationRequest(
                            booking.getUserId(), booking.getCustomerEmail(), "BOOKING",
                            "Booking confirmed", "Your booking " + ref + " has been confirmed."
                    ));
                } catch (FeignException ex) {
                    notificationError = "Notification service returned HTTP " + ex.status();
                    log.error("Booking {} was confirmed, but customer notification failed: {}", ref, ex.getMessage());
                }
            }

        } catch (Exception ex) {
            // COMPENSATING ROLLBACK
            for (BookingLeg leg : reservedLegs) {
                try {
                    inventoryClient.release(leg.getLockId());
                    leg.setLegStatus(LegStatus.RELEASED);
                    legRepo.save(leg);
                } catch (Exception ignored) {}
            }
            if (packageQuotaReserved && req.packageId() != null) {
                try {
                    packageClient.releaseQuota(req.packageId(), req.travelersCount());
                } catch (Exception ignored) {}
            }
            if (paymentProcessed) {
                try {
                    paymentClient.refund(booking.getId(), "Booking confirmation failed");
                } catch (RuntimeException refundError) {
                    log.error("Failed to refund failed booking {}", ref, refundError);
                }
            }
            booking.setStatus(BookingStatus.FAILED);
            bookingRepo.save(booking);
            recordSaga(booking, "COMPENSATE_INVENTORY", SagaEventStatus.COMPENSATED, Map.of("reason", ex.getMessage()));
            sseService.pushStatus(booking.getId(), BookingStatus.FAILED, "Rolled back: " + ex.getMessage());
        }

        return toResponse(booking, notificationError);
    }

    @Transactional
    public SeatHoldResponse createSeatHold(UUID userId, String email, SeatHoldRequest request) {
        validatePassengerCount(request.passengers(), request.unitsCount());
        if (request.unitIds() != null && !request.unitIds().isEmpty()
                && request.seatLabels() != null && !request.seatLabels().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Provide unitIds or seatLabels, not both");
        }
        inventoryClient.getUnits(request.inventoryId());
        List<UUID> unitIds = request.unitIds();
        if (request.seatLabels() != null && !request.seatLabels().isEmpty()) {
            unitIds = resolveSeatLabels(request.inventoryId(), request.seatLabels());
        }

        String reference = "VC-2026-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT);
        Booking booking = new Booking();
        booking.setBookingReference(reference);
        booking.setUserId(userId);
        booking.setCustomerEmail(email);
        booking.setCustomerName(request.customerName());
        booking.setCustomerPhone(request.customerPhone());
        booking.setBookedByRole("CUSTOMER");
        booking.setItineraryGroupId(UUID.randomUUID());
        booking.setTripType(TripType.ONE_WAY);
        booking.setBookingType(BookingType.DIRECT_INVENTORY);
        booking.setTravelersCount(request.unitsCount());
        booking.setTotalAmount(BigDecimal.ZERO);
        booking.setPaidAmount(BigDecimal.ZERO);
        booking.setStatus(BookingStatus.PENDING);
        populateCustomerProfile(booking, email);
        booking = bookingRepo.save(booking);

        UUID lockId = null;
        try {
            List<String> genders = resolvePassengerGenders(request.passengerGenders(), request.passengers());
            InventoryReserveResponse reservation = inventoryClient.reserve(new InventoryReserveRequest(
                    reference, request.inventoryId(), unitIds, request.unitsCount(),
                    genders, request.familyBooking()
            ));
            lockId = reservation.lockId();
            BookingLeg leg = saveLeg(booking, request.inventoryId(),
                    nonBlank(request.inventoryType(), "AIRWAY"), reservation);
            booking.setTotalAmount(reservation.totalAmount());
            booking.setLockExpiresAt(reservation.expiresAt());
            booking.setSelectedSeatsJson(toJson(selectedSeatDetails(request.inventoryId(), reservation.reservedUnitIds())));
            booking.setSeatPreferencesJson(toJson(Map.of(
                    "passengers", request.passengers() == null ? List.of() : request.passengers(),
                    "passengerGenders", genders,
                    "familyBooking", request.familyBooking()
            )));
            booking.setStatus(BookingStatus.SEATS_RESERVED);
            bookingRepo.save(booking);
            recordSaga(booking, "HOLD_INVENTORY", SagaEventStatus.SUCCESS,
                    Map.of("lockId", reservation.lockId().toString()));
            return new SeatHoldResponse(booking.getId(), reference, reservation.reservedUnitIds(),
                    reservation.totalAmount(), reservation.expiresAt(),
                    selectedSeatDetails(request.inventoryId(), reservation.reservedUnitIds()));
        } catch (RuntimeException ex) {
            if (lockId != null) {
                try {
                    inventoryClient.release(lockId);
                } catch (RuntimeException releaseError) {
                    log.error("Failed to release seat hold after creation error {}", reference, releaseError);
                }
            }
            booking.setStatus(BookingStatus.FAILED);
            bookingRepo.save(booking);
            throw ex;
        }
    }

    @Transactional
    public void releaseSeatHold(UUID holdId, UUID userId, String email, String role) {
        Booking booking = bookingRepo.findById(holdId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Seat hold not found"));
        ensureCanAccess(booking, userId, email, role);
        if (booking.getStatus() == BookingStatus.CANCELLED) return;
        if (booking.getStatus() != BookingStatus.SEATS_RESERVED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Seat hold is no longer active");
        }
        for (BookingLeg leg : legRepo.findByBookingId(holdId)) {
            if (leg.getLockId() != null) inventoryClient.release(leg.getLockId());
            leg.setLegStatus(LegStatus.RELEASED);
            legRepo.save(leg);
        }
        booking.setStatus(BookingStatus.CANCELLED);
        bookingRepo.save(booking);
        recordSaga(booking, "RELEASE_SEAT_HOLD", SagaEventStatus.COMPENSATED, Map.of("releasedBy", role));
    }

    @Transactional
    public BookingResponse createMultiLegBooking(UUID userId, String email, MultiLegBookingRequest req) {
        if (req.legs().size() < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At least two legs are required");
        }
        if (req.tripType() == TripType.ROUND_TRIP && req.legs().size() != 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A round trip must contain exactly two legs");
        }
        if (req.tripType() == TripType.ONE_WAY) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "One-way trips must use the single-booking endpoint");
        }
        validatePassengerCount(req.passengers(), req.travelersCount());
        List<String> passengerGenders = resolvePassengerGenders(req.passengerGenders(), req.passengers());
        String ref = "VC-2026-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT);
        UUID itineraryGroupId = UUID.randomUUID();
        Booking booking = new Booking();
        booking.setBookingReference(ref);
        booking.setUserId(userId);
        booking.setCustomerEmail(email);
        populateCustomerProfile(booking, email);
        booking.setBookedByRole("CUSTOMER");
        booking.setItineraryGroupId(itineraryGroupId);
        booking.setTripType(req.tripType() == null ? TripType.MULTI_CITY : req.tripType());
        booking.setBookingType(BookingType.DIRECT_INVENTORY);
        booking.setTravelersCount(req.travelersCount());
        booking.setTotalAmount(BigDecimal.ZERO);
        booking.setStatus(BookingStatus.PENDING);
        booking = bookingRepo.save(booking);

        List<BookingLeg> reservedLegs = new ArrayList<>();
        boolean paymentProcessed = false;
        try {
            BigDecimal total = BigDecimal.ZERO;
            OffsetDateTime earliestExpiry = null;
            List<Map<String, Object>> selectedSeats = new ArrayList<>();
            for (MultiLegItemRequest legRequest : req.legs()) {
                if (legRequest.unitIds() != null && !legRequest.unitIds().isEmpty()
                        && legRequest.seatLabels() != null && !legRequest.seatLabels().isEmpty()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Provide unitIds or seatLabels per leg, not both");
                }
                List<UUID> ids = legRequest.unitIds();
                if (legRequest.seatLabels() != null && !legRequest.seatLabels().isEmpty()) {
                    ids = resolveSeatLabels(legRequest.inventoryId(), legRequest.seatLabels());
                }
                InventoryReserveResponse reservation = inventoryClient.reserve(new InventoryReserveRequest(
                        ref, legRequest.inventoryId(), ids, req.travelersCount(),
                        passengerGenders, req.familyBooking()
                ));
                reservedLegs.add(saveLeg(booking, legRequest.inventoryId(),
                        nonBlank(legRequest.inventoryType(), "AIRWAY"), reservation));
                selectedSeats.addAll(selectedSeatDetails(legRequest.inventoryId(), reservation.reservedUnitIds()));
                total = total.add(reservation.totalAmount());
                earliestExpiry = earliestExpiry == null || reservation.expiresAt().isBefore(earliestExpiry)
                        ? reservation.expiresAt() : earliestExpiry;
            }
            booking.setTotalAmount(total);
            booking.setLockExpiresAt(earliestExpiry);
            booking.setSelectedSeatsJson(toJson(selectedSeats));
            booking.setSeatPreferencesJson(toJson(Map.of(
                    "passengers", req.passengers() == null ? List.of() : req.passengers(),
                    "passengerGenders", passengerGenders,
                    "familyBooking", req.familyBooking()
            )));
            booking.setStatus(BookingStatus.SEATS_RESERVED);
            bookingRepo.save(booking);

            PaymentChargeResponse payment = paymentClient.charge(new PaymentChargeRequest(
                    booking.getId(), userId, req.idempotencyKey(), total, req.paymentMethod(), false,
                    req.maskedInstrument(), req.gatewayOrderId(), req.promoCode(), req.loyaltyRedemptionAmount()
            ));
            if (!"SUCCESS".equals(payment.status())) {
                throw new IllegalStateException(payment.failureReason() == null ? "Payment failed" : payment.failureReason());
            }
            paymentProcessed = true;
            booking.setPaidAmount(payment.amount() != null ? payment.amount() : total);
            for (BookingLeg leg : reservedLegs) {
                inventoryClient.confirm(leg.getLockId());
                leg.setLegStatus(LegStatus.CONFIRMED);
                legRepo.save(leg);
            }
            booking.setStatus(BookingStatus.CONFIRMED);
            bookingRepo.save(booking);
            recordSaga(booking, "MULTI_LEG_CONFIRMED", SagaEventStatus.SUCCESS,
                    Map.of("legs", reservedLegs.size(), "itineraryGroupId", itineraryGroupId.toString()));
            sseService.pushStatus(booking.getId(), BookingStatus.CONFIRMED, "Multi-leg itinerary confirmed");
            if (booking.getCustomerEmail() != null && !booking.getCustomerEmail().isBlank()) {
                try {
                    notificationClient.send(new SendBookingNotificationRequest(
                            booking.getUserId(), booking.getCustomerEmail(), "BOOKING",
                            "Multi-leg booking confirmed", "Your itinerary " + ref + " has been confirmed."
                    ));
                } catch (FeignException ex) {
                    log.error("Multi-leg booking {} was confirmed, but customer notification failed: {}",
                            ref, ex.getMessage());
                }
            }
            return toResponse(booking);
        } catch (RuntimeException ex) {
            for (BookingLeg leg : reservedLegs) {
                try {
                    inventoryClient.release(leg.getLockId());
                    leg.setLegStatus(LegStatus.RELEASED);
                    legRepo.save(leg);
                } catch (RuntimeException releaseError) {
                    log.error("Failed to release lock {} for multi-leg booking {}", leg.getLockId(), ref, releaseError);
                }
            }
            if (paymentProcessed) {
                try {
                    paymentClient.refund(booking.getId(), "Multi-leg booking rolled back");
                } catch (RuntimeException refundError) {
                    log.error("Failed to refund rolled-back multi-leg booking {}", ref, refundError);
                }
            }
            booking.setStatus(BookingStatus.FAILED);
            bookingRepo.save(booking);
            recordSaga(booking, "MULTI_LEG_COMPENSATION", SagaEventStatus.COMPENSATED,
                    Map.of("reason", ex.getMessage() == null ? ex.getClass().getSimpleName() : ex.getMessage()));
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Multi-leg booking failed and was rolled back", ex);
        }
    }

    @Transactional
    public BookingResponse createAdminAssistedBooking(UUID adminId, String adminEmail,
                                                       AdminAssistedBookingRequest req) {
        boolean hasInventory = req.inventoryId() != null;
        boolean hasPackage = req.packageId() != null;
        if (hasInventory == hasPackage) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Provide exactly one of inventoryId or packageId");
        }
        if (req.unitIds() != null && !req.unitIds().isEmpty()
                && req.seatLabels() != null && !req.seatLabels().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Provide unitIds or seatLabels, not both");
        }
        int passengerCount = req.passengers().size();
        if (req.unitIds() != null && !req.unitIds().isEmpty() && req.unitIds().size() != passengerCount) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Provide one unitId per passenger");
        }
        if (req.seatLabels() != null && !req.seatLabels().isEmpty() && req.seatLabels().size() != passengerCount) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Provide one seat label per passenger");
        }

        String customerEmail = req.customerEmail().trim();
        CustomerProfileResponse profile = null;
        try {
            profile = authClient.findCustomerByEmail(customerEmail);
        } catch (FeignException.NotFound ignored) {
            // Unregistered customers are linked by email after signup.
        }
        if (profile != null && !"CUSTOMER".equals(profile.role())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The email belongs to a non-customer account");
        }

        String ref = "VC-2026-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT);
        Booking booking = new Booking();
        booking.setBookingReference(ref);
        booking.setUserId(profile != null ? profile.id() : null);
        booking.setCustomerName(profile != null ? profile.fullName() : req.customerName().trim());
        booking.setCustomerEmail(profile != null ? profile.email() : customerEmail);
        booking.setCustomerPhone(req.customerPhone());
        booking.setBookedByRole("ADMIN");
        booking.setBookedByAdminId(adminId);
        booking.setBookedByAdminEmail(adminEmail);
        booking.setSupportNote(req.supportNote());
        booking.setItineraryGroupId(UUID.randomUUID());
        booking.setTripType(TripType.ONE_WAY);
        booking.setPaidAmount(BigDecimal.ZERO);
        booking.setBookingType(hasInventory ? BookingType.DIRECT_INVENTORY : BookingType.CURATED_PACKAGE);
        booking.setPackageId(req.packageId());
        booking.setTravelersCount(passengerCount);
        booking.setTotalAmount(BigDecimal.ZERO);
        booking.setStatus(BookingStatus.PENDING);
        booking = bookingRepo.save(booking);

        List<BookingLeg> reservedLegs = new ArrayList<>();
        boolean packageQuotaReserved = false;
        try {
            BigDecimal total = BigDecimal.ZERO;
            OffsetDateTime earliestExpiry = null;
            List<Map<String, Object>> selectedSeats = new ArrayList<>();
            List<String> passengerGenders = req.passengers().stream()
                    .map(PassengerRequest::gender).toList();

            if (hasInventory) {
                List<UUID> selectedIds = req.unitIds() != null && !req.unitIds().isEmpty()
                        ? req.unitIds()
                        : resolveSeatLabels(req.inventoryId(), req.seatLabels());
                InventoryReserveResponse reservation = inventoryClient.reserve(new InventoryReserveRequest(
                        ref, req.inventoryId(), selectedIds, passengerCount, passengerGenders, req.familyBooking()
                ));
                reservedLegs.add(saveLeg(booking, req.inventoryId(),
                        nonBlank(req.inventoryType(), "AIRWAY"), reservation));
                total = reservation.totalAmount();
                earliestExpiry = reservation.expiresAt();
                selectedSeats.addAll(selectedSeatDetails(req.inventoryId(), reservation.reservedUnitIds()));
            } else {
                PackageDetailsResponse pkg = packageClient.getPackage(req.packageId());
                if (pkg.legs() == null || pkg.legs().isEmpty()) {
                    throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Package has no reservable inventory legs");
                }
                boolean hasExplicitSeats = (req.unitIds() != null && !req.unitIds().isEmpty())
                        || (req.seatLabels() != null && !req.seatLabels().isEmpty());
                if (hasExplicitSeats && pkg.legs().size() != 1) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST, "Explicit seat selection is supported only for single-leg packages"
                    );
                }
                packageClient.reserveQuota(req.packageId(), passengerCount);
                packageQuotaReserved = true;
                for (PackageLegItem pkgLeg : pkg.legs()) {
                    List<UUID> selectedIds = req.unitIds() != null && !req.unitIds().isEmpty()
                            ? req.unitIds()
                            : resolveSeatLabels(pkgLeg.inventoryId(), req.seatLabels());
                    InventoryReserveResponse reservation = inventoryClient.reserve(new InventoryReserveRequest(
                            ref, pkgLeg.inventoryId(), selectedIds, passengerCount, passengerGenders, req.familyBooking()
                    ));
                    reservedLegs.add(saveLeg(booking, pkgLeg.inventoryId(), pkgLeg.inventoryType(), reservation));
                    selectedSeats.addAll(selectedSeatDetails(pkgLeg.inventoryId(), reservation.reservedUnitIds()));
                    total = total.add(reservation.totalAmount());
                    earliestExpiry = earliestExpiry == null || reservation.expiresAt().isBefore(earliestExpiry)
                            ? reservation.expiresAt() : earliestExpiry;
                }
                if (pkg.finalPrice() != null) {
                    total = pkg.finalPrice().multiply(BigDecimal.valueOf(passengerCount));
                }
            }

            booking.setTotalAmount(total);
            booking.setLockExpiresAt(earliestExpiry);
            booking.setSelectedSeatsJson(toJson(selectedSeats));
            booking.setSeatPreferencesJson(toJson(Map.of(
                    "passengers", req.passengers(),
                    "familyBooking", req.familyBooking(),
                    "stayOptions", req.stayOptions() == null ? "" : req.stayOptions(),
                    "mealPlan", req.mealPlan() == null ? "" : req.mealPlan()
            )));
            booking.setStatus(BookingStatus.SEATS_RESERVED);
            bookingRepo.save(booking);
            recordSaga(booking, "RESERVE_INVENTORY", SagaEventStatus.SUCCESS,
                    Map.of("legs", reservedLegs.size(), "bookedByRole", "ADMIN"));

            for (BookingLeg leg : reservedLegs) {
                inventoryClient.confirm(leg.getLockId());
                leg.setLegStatus(LegStatus.CONFIRMED);
                legRepo.save(leg);
            }
            booking.setStatus(BookingStatus.CONFIRMED);
            bookingRepo.save(booking);
            recordSaga(booking, "CONFIRM_BOOKING", SagaEventStatus.SUCCESS, Map.of("ref", ref));

            String notificationError = null;
            try {
                notificationClient.send(new SendBookingNotificationRequest(
                        profile != null ? profile.id() : null,
                        booking.getCustomerEmail(),
                        "BOOKING",
                        "Booking confirmed",
                        "Your booking " + ref + " has been confirmed."
                ));
                recordSaga(booking, "NOTIFY_CUSTOMER", SagaEventStatus.SUCCESS, Map.of("email", booking.getCustomerEmail()));
            } catch (FeignException ex) {
                notificationError = "Notification service returned HTTP " + ex.status();
                log.error("Booking {} was confirmed, but customer notification failed: {}", ref, ex.getMessage());
                recordSaga(booking, "NOTIFY_CUSTOMER", SagaEventStatus.FAILED, Map.of("error", notificationError));
            }
            sseService.pushStatus(booking.getId(), BookingStatus.CONFIRMED, "Admin-assisted booking confirmed");
            return toResponse(booking, notificationError);
        } catch (RuntimeException ex) {
            for (BookingLeg leg : reservedLegs) {
                try {
                    inventoryClient.release(leg.getLockId());
                    leg.setLegStatus(LegStatus.RELEASED);
                    legRepo.save(leg);
                } catch (RuntimeException releaseError) {
                    log.error("Failed to release inventory lock {} for booking {}", leg.getLockId(), ref, releaseError);
                }
            }
            if (packageQuotaReserved) {
                try {
                    packageClient.releaseQuota(req.packageId(), passengerCount);
                } catch (RuntimeException releaseError) {
                    log.error("Failed to release package quota for booking {}", ref, releaseError);
                }
            }
            booking.setStatus(BookingStatus.FAILED);
            bookingRepo.save(booking);
            recordSaga(booking, "ADMIN_ASSISTED_BOOKING", SagaEventStatus.FAILED,
                    Map.of("reason", ex.getMessage() == null ? ex.getClass().getSimpleName() : ex.getMessage()));
            throw ex;
        }
    }

    @Transactional
    public BookingResponse cancelBooking(UUID bookingId, UUID userId, String role) {
        return cancelBooking(bookingId, userId, null, role);
    }

    @Transactional
    public BookingResponse cancelBooking(UUID bookingId, UUID userId, String email, String role) {
        Booking booking = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found"));

        ensureCanAccess(booking, userId, email, role);
        if (booking.getStatus() == BookingStatus.CANCELLED) {
            return toResponse(booking);
        }

        CancellationPreviewResponse preview = calculateCancellationPreview(booking);
        booking.setCancellationFee(preview.cancellationFee());
        booking.setRefundAmount(booking.getStatus() == BookingStatus.CONFIRMED
                ? preview.refundAmount() : BigDecimal.ZERO);
        List<BookingLeg> legs = legRepo.findByBookingId(bookingId);
        for (BookingLeg leg : legs) {
            if (leg.getLockId() != null) {
                inventoryClient.release(leg.getLockId());
            }
            leg.setLegStatus(LegStatus.RELEASED);
            legRepo.save(leg);
        }

        if (booking.getBookingType() == BookingType.CURATED_PACKAGE && booking.getPackageId() != null) {
            packageClient.releaseQuota(booking.getPackageId(), booking.getTravelersCount());
        }
        if (booking.getStatus() == BookingStatus.CONFIRMED && booking.getRefundAmount().signum() > 0) {
            paymentClient.refundPartial(booking.getId(),
                    booking.getRefundAmount(), "Booking cancelled");
        }

        booking.setStatus(BookingStatus.CANCELLED);
        bookingRepo.save(booking);
        recordSaga(booking, "CANCEL_AND_REFUND", SagaEventStatus.COMPENSATED, Map.of("cancelledBy", role));
        sseService.pushStatus(booking.getId(), BookingStatus.CANCELLED, "Booking cancelled & seats released");

        String notificationError = null;
        if (booking.getCustomerEmail() != null && !booking.getCustomerEmail().isBlank()) {
            try {
                notificationClient.send(new SendBookingNotificationRequest(
                        booking.getUserId(), booking.getCustomerEmail(), "BOOKING",
                        "Booking cancelled", "Booking " + booking.getBookingReference()
                                + " was cancelled. Refund amount: " + booking.getRefundAmount()
                                + " INR. Cancellation fee: " + booking.getCancellationFee() + " INR."
                ));
            } catch (FeignException ex) {
                notificationError = "Notification service returned HTTP " + ex.status();
                log.error("Booking {} was cancelled, but customer notification failed: {}",
                        booking.getBookingReference(), ex.getMessage());
            }
        }
        return toResponse(booking, notificationError);
    }

    @Transactional(readOnly = true)
    public CancellationPreviewResponse previewCancellation(UUID bookingId, UUID userId, String email, String role) {
        Booking booking = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found"));
        ensureCanAccess(booking, userId, email, role);
        return calculateCancellationPreview(booking);
    }

    @Transactional
    public BookingResponse rescheduleBooking(UUID bookingId, UUID userId, String email, String role,
                                             RescheduleRequest request) {
        Booking booking = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found"));
        ensureCanAccess(booking, userId, email, role);
        if (booking.getStatus() != BookingStatus.CONFIRMED
                || booking.getBookingType() != BookingType.DIRECT_INVENTORY) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only confirmed direct-inventory bookings can be rescheduled");
        }
        List<BookingLeg> oldLegs = legRepo.findByBookingId(bookingId);
        if (oldLegs.size() != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Rescheduling is supported for single-leg bookings only");
        }
        if (request.unitIds() != null && !request.unitIds().isEmpty()
                && request.seatLabels() != null && !request.seatLabels().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Provide unitIds or seatLabels, not both");
        }
        List<UUID> selectedIds = request.unitIds();
        if (request.seatLabels() != null && !request.seatLabels().isEmpty()) {
            selectedIds = resolveSeatLabels(request.inventoryId(), request.seatLabels());
        }
        String newReference = booking.getBookingReference() + "-R-" + UUID.randomUUID().toString().substring(0, 6);
        InventoryReserveResponse newReservation = inventoryClient.reserve(new InventoryReserveRequest(
                newReference, request.inventoryId(), selectedIds, booking.getTravelersCount(),
                request.passengerGenders(), request.familyBooking()
        ));
        BigDecimal oldAmount = booking.getPaidAmount() != null
                ? booking.getPaidAmount() : booking.getTotalAmount();
        BigDecimal difference = newReservation.totalAmount().subtract(oldAmount);
        String paymentMethod = nonBlank(request.paymentMethod(), "UPI");
        String idempotencyKey = nonBlank(request.idempotencyKey(), "reschedule-" + UUID.randomUUID());

        try {
            if (difference.signum() > 0) {
                PaymentChargeResponse charge = paymentClient.charge(new PaymentChargeRequest(
                        booking.getId(), booking.getUserId(), idempotencyKey, difference, paymentMethod, false
                ));
                if (!"SUCCESS".equals(charge.status())) {
                    throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Additional payment for reschedule failed");
                }
            } else if (difference.signum() < 0) {
                paymentClient.refundPartial(booking.getId(), difference.abs(), "Reschedule fare difference");
            }
            inventoryClient.confirm(newReservation.lockId());
            BookingLeg previousLeg = oldLegs.get(0);
            inventoryClient.release(previousLeg.getLockId());
            legRepo.deleteAll(oldLegs);
            BookingLeg replacement = saveLeg(booking, request.inventoryId(),
                    nonBlank(request.inventoryType(), "AIRWAY"), newReservation);
            replacement.setLegStatus(LegStatus.CONFIRMED);
            legRepo.save(replacement);
            booking.setTotalAmount(newReservation.totalAmount());
            booking.setPaidAmount(newReservation.totalAmount());
            booking.setLockExpiresAt(null);
            booking.setSelectedSeatsJson(toJson(selectedSeatDetails(request.inventoryId(), newReservation.reservedUnitIds())));
            booking.setSeatPreferencesJson(toJson(Map.of(
                    "passengerGenders", request.passengerGenders() == null ? List.of() : request.passengerGenders(),
                    "familyBooking", request.familyBooking()
            )));
            booking.setTripType(TripType.ONE_WAY);
            bookingRepo.save(booking);
            recordSaga(booking, "RESCHEDULE_CONFIRMED", SagaEventStatus.SUCCESS,
                    Map.of("inventoryId", request.inventoryId().toString()));
            return toResponse(booking);
        } catch (RuntimeException ex) {
            try {
                inventoryClient.release(newReservation.lockId());
            } catch (RuntimeException releaseError) {
                log.error("Failed to release new lock during reschedule rollback for {}", booking.getBookingReference(), releaseError);
            }
            if (difference.signum() > 0) {
                try {
                    paymentClient.refundPartial(booking.getId(), difference, "Reschedule rollback");
                } catch (RuntimeException refundError) {
                    log.error("Failed to refund reschedule charge for {}", booking.getBookingReference(), refundError);
                }
            } else if (difference.signum() < 0) {
                try {
                    PaymentChargeResponse recoveryCharge = paymentClient.charge(new PaymentChargeRequest(
                            booking.getId(), booking.getUserId(), idempotencyKey + "-rollback",
                            difference.abs(), paymentMethod, false
                    ));
                    if (!"SUCCESS".equals(recoveryCharge.status())) {
                        log.error("Failed to reverse the reschedule refund for {}", booking.getBookingReference());
                    }
                } catch (RuntimeException chargeError) {
                    log.error("Failed to reverse the reschedule refund for {}", booking.getBookingReference(), chargeError);
                }
            }
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public BookingResponse findByPnr(String reference, UUID userId, String email, String role) {
        Booking booking = bookingRepo.findByBookingReferenceIgnoreCase(reference.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking reference not found"));
        ensureCanAccess(booking, userId, email, role);
        return toResponse(booking);
    }

    private CancellationPreviewResponse calculateCancellationPreview(Booking booking) {
        OffsetDateTime departure = null;
        for (BookingLeg leg : legRepo.findByBookingId(booking.getId())) {
            OffsetDateTime candidate = inventoryClient.getInventoryItem(leg.getInventoryId()).departureTime();
            if (candidate != null && (departure == null || candidate.isBefore(departure))) {
                departure = candidate;
            }
        }
        int feePercent = 50;
        if (departure != null) {
            long hoursRemaining = java.time.Duration.between(OffsetDateTime.now(), departure).toHours();
            feePercent = hoursRemaining > 48 ? 10 : hoursRemaining >= 12 ? 25 : 50;
        }
        BigDecimal refundableBase = booking.getPaidAmount() != null
                ? booking.getPaidAmount()
                : ("ADMIN".equals(booking.getBookedByRole()) ? BigDecimal.ZERO : booking.getTotalAmount());
        BigDecimal fee = refundableBase
                .multiply(BigDecimal.valueOf(feePercent))
                .divide(BigDecimal.valueOf(100), 2, java.math.RoundingMode.HALF_UP);
        BigDecimal refund = refundableBase.subtract(fee).max(BigDecimal.ZERO);
        return new CancellationPreviewResponse(booking.getId(), feePercent, fee, refund, departure);
    }

    private void ensureCanAccess(Booking booking, UUID userId, String email, String role) {
        boolean privileged = "ADMIN".equals(role) || "SUPER_ADMIN".equals(role);
        boolean sameUser = Objects.equals(booking.getUserId(), userId);
        boolean sameEmail = email != null && booking.getCustomerEmail() != null
                && booking.getCustomerEmail().equalsIgnoreCase(email);
        if (!privileged && !sameUser && !sameEmail) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to access this booking");
        }
    }

    private void populateCustomerProfile(Booking booking, String email) {
        if (email == null || email.isBlank()) return;
        try {
            CustomerProfileResponse profile = authClient.findCustomerByEmail(email);
            booking.setCustomerName(profile.fullName());
            booking.setCustomerEmail(profile.email());
        } catch (FeignException ex) {
            log.warn("Customer profile lookup failed with HTTP {}", ex.status());
        }
    }

    private List<String> resolvePassengerGenders(List<String> explicitGenders, List<PassengerRequest> passengers) {
        if (explicitGenders != null && !explicitGenders.isEmpty()) return explicitGenders;
        if (passengers == null || passengers.isEmpty()) return List.of();
        return passengers.stream().map(PassengerRequest::gender).toList();
    }

    private void validatePassengerCount(List<PassengerRequest> passengers, int travelersCount) {
        if (passengers != null && !passengers.isEmpty() && passengers.size() != travelersCount) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Passenger count must match travelersCount");
        }
    }

    public List<BookingResponse> getUserBookings(UUID userId, String email) {
        return bookingRepo.findVisibleToCustomer(userId, email).stream().map(this::toResponse).toList();
    }

    public List<BookingResponse> getAllBookings() {
        return bookingRepo.findAll().stream().map(this::toResponse).toList();
    }

    public BookingResponse getById(UUID id) {
        Booking b = bookingRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found"));
        return toResponse(b);
    }

    @Transactional(readOnly = true)
    public boolean isReviewEligible(UUID userId, UUID inventoryId) {
        return bookingRepo.hasConfirmedBookingForInventory(userId, inventoryId);
    }

    private BookingLeg saveLeg(Booking booking, UUID inventoryId, String inventoryType, InventoryReserveResponse res) {
        BookingLeg leg = new BookingLeg();
        leg.setBooking(booking);
        leg.setInventoryId(inventoryId);
        leg.setInventoryType(inventoryType != null ? inventoryType : "AIRWAY");
        leg.setUnitIds(res.reservedUnitIds().toArray(UUID[]::new));
        leg.setLegAmount(res.totalAmount());
        leg.setLockId(res.lockId());
        leg.setLegStatus(LegStatus.RESERVED);
        return legRepo.save(leg);
    }

    private List<UUID> resolveSeatLabels(UUID inventoryId, List<String> seatLabels) {
        if (seatLabels == null || seatLabels.isEmpty()) return null;
        Map<String, InventoryUnitView> byLabel = new HashMap<>();
        for (InventoryUnitView unit : inventoryClient.getUnits(inventoryId)) {
            byLabel.put(unit.unitLabel().toLowerCase(Locale.ROOT), unit);
        }
        List<UUID> ids = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (String seatLabel : seatLabels) {
            String key = seatLabel == null ? "" : seatLabel.trim().toLowerCase(Locale.ROOT);
            InventoryUnitView unit = byLabel.get(key);
            if (unit == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown seat label: " + seatLabel);
            }
            if (!seen.add(key)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duplicate seat label: " + seatLabel);
            }
            ids.add(unit.id());
        }
        return ids;
    }

    private List<Map<String, Object>> selectedSeatDetails(UUID inventoryId, List<UUID> unitIds) {
        Set<UUID> selected = new HashSet<>(unitIds);
        return inventoryClient.getUnits(inventoryId).stream()
                .filter(unit -> selected.contains(unit.id()))
                .map(unit -> {
                    Map<String, Object> details = new LinkedHashMap<>();
                    details.put("inventoryId", inventoryId);
                    details.put("unitId", unit.id());
                    details.put("seatLabel", unit.unitLabel());
                    details.put("deck", unit.deck());
                    details.put("rowNumber", unit.rowNumber());
                    details.put("colLetter", unit.colLetter());
                    details.put("seatType", unit.seatType());
                    details.put("coachClass", unit.coachClass());
                    details.put("extraFee", unit.extraFee());
                    return details;
                })
                .toList();
    }

    private String toJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Unable to serialize booking preferences", ex);
        }
    }

    private String nonBlank(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }

    private void recordSaga(Booking booking, String step, SagaEventStatus status, Map<String, Object> payload) {
        SagaEvent ev = new SagaEvent();
        ev.setBooking(booking);
        ev.setStepName(step);
        ev.setEventStatus(status);
        ev.setPayload(payload);
        sagaRepo.save(ev);
    }

    private BookingResponse toResponse(Booking b) {
        return toResponse(b, null);
    }

    private BookingResponse toResponse(Booking b, String notificationError) {
        List<BookingLegView> legs = legRepo.findByBookingId(b.getId()).stream()
                .map(l -> new BookingLegView(l.getId(), l.getInventoryId(), l.getInventoryType(),
                        List.of(l.getUnitIds()), l.getLegAmount(), l.getLockId(), l.getLegStatus()))
                .toList();

        List<SagaEventView> trail = sagaRepo.findByBookingIdOrderByCreatedAtAsc(b.getId()).stream()
                .map(s -> new SagaEventView(s.getStepName(), s.getEventStatus(), s.getCreatedAt()))
                .toList();

        return new BookingResponse(
                b.getId(), b.getBookingReference(), b.getUserId(), b.getBookingType(),
                b.getPackageId(), b.getTravelersCount(), b.getTotalAmount(), b.getPaidAmount(), b.getCurrency(),
                b.getStatus(), b.getLockExpiresAt(), b.getCreatedAt(),
                b.getCustomerName(), b.getCustomerEmail(), b.getCustomerPhone(),
                b.getBookedByRole(), b.getBookedByAdminId(), b.getBookedByAdminEmail(),
                b.getSupportNote(), b.getSelectedSeatsJson(), b.getSeatPreferencesJson(),
                b.getItineraryGroupId(), b.getTripType(), b.getCancellationFee(), b.getRefundAmount(),
                notificationError, legs, trail,
                b.getCheckedInAt(), b.getCheckedInBy()
        );
    }

    @Transactional
    public VerifyTicketResponse verifyTicket(VerifyTicketRequest req, String adminEmail) {
        String pnr = req.pnr();
        UUID bookingId = req.bookingId();
        String qrData = req.qrData();

        if (qrData != null && !qrData.isBlank()) {
            String trimmed = qrData.trim();
            if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
                try {
                    com.fasterxml.jackson.databind.JsonNode node = objectMapper.readTree(trimmed);
                    if (node.hasNonNull("pnr")) pnr = node.get("pnr").asText();
                    else if (node.hasNonNull("bookingReference")) pnr = node.get("bookingReference").asText();
                    if (node.hasNonNull("bookingId")) {
                        try { bookingId = UUID.fromString(node.get("bookingId").asText()); } catch (Exception ignored) {}
                    }
                } catch (Exception ignored) {}
            } else if (trimmed.contains(":")) {
                pnr = trimmed.split(":")[0].trim();
            } else if (pnr == null || pnr.isBlank()) {
                pnr = trimmed;
            }
        }

        Booking booking = null;
        if (bookingId != null) {
            booking = bookingRepo.findById(bookingId).orElse(null);
        }
        if (booking == null && pnr != null && !pnr.isBlank()) {
            booking = bookingRepo.findByBookingReferenceIgnoreCase(pnr.trim()).orElse(null);
        }

        if (booking == null) {
            return new VerifyTicketResponse(false, "INVALID", "Ticket not found in VoyageCraft system",
                    pnr, bookingId, null, List.of(), List.of(), null, null, null, null, null);
        }

        String mode = extractMode(booking);
        List<String> passengers = extractPassengerNames(booking);
        List<String> seats = extractSeatLabels(booking);
        String origin = null;
        String destination = null;
        OffsetDateTime departureTime = null;

        List<BookingLeg> legs = legRepo.findByBookingId(booking.getId());
        if (!legs.isEmpty()) {
            try {
                InventoryItemView inv = inventoryClient.getInventoryItem(legs.get(0).getInventoryId());
                if (inv != null) {
                    origin = inv.origin();
                    destination = inv.destination();
                    departureTime = inv.departureTime();
                    if (inv.inventoryType() != null) {
                        mode = inv.inventoryType();
                    }
                }
            } catch (Exception ignored) {}
        }

        if (booking.getStatus() == BookingStatus.CANCELLED || booking.getStatus() == BookingStatus.FAILED) {
            return new VerifyTicketResponse(false, "CANCELLED", "Ticket is cancelled: " + booking.getStatus(),
                    booking.getBookingReference(), booking.getId(), mode, passengers, seats,
                    origin, destination, departureTime, booking.getCheckedInAt(), booking.getCheckedInBy());
        }

        if (booking.getCheckedInAt() != null) {
            return new VerifyTicketResponse(false, "ALREADY_USED", "Ticket already scanned at " + booking.getCheckedInAt(),
                    booking.getBookingReference(), booking.getId(), mode, passengers, seats,
                    origin, destination, departureTime, booking.getCheckedInAt(), booking.getCheckedInBy());
        }

        booking.setCheckedInAt(OffsetDateTime.now());
        booking.setCheckedInBy(adminEmail != null && !adminEmail.isBlank() ? adminEmail : "ADMIN");
        bookingRepo.save(booking);

        return new VerifyTicketResponse(true, "VALID", "VALID BOARDING PASS",
                booking.getBookingReference(), booking.getId(), mode, passengers, seats,
                origin, destination, departureTime, booking.getCheckedInAt(), booking.getCheckedInBy());
    }

    private String extractMode(Booking b) {
        if (b.getBookingType() == BookingType.CURATED_PACKAGE) return "PACKAGE";
        List<BookingLeg> legs = legRepo.findByBookingId(b.getId());
        if (!legs.isEmpty() && legs.get(0).getInventoryType() != null) {
            return legs.get(0).getInventoryType();
        }
        return "TRAVEL";
    }

    private List<String> extractPassengerNames(Booking b) {
        List<String> names = new ArrayList<>();
        if (b.getSeatPreferencesJson() != null && !b.getSeatPreferencesJson().isBlank()) {
            try {
                com.fasterxml.jackson.databind.JsonNode node = objectMapper.readTree(b.getSeatPreferencesJson());
                if (node.has("passengers") && node.get("passengers").isArray()) {
                    for (com.fasterxml.jackson.databind.JsonNode p : node.get("passengers")) {
                        if (p.hasNonNull("name")) names.add(p.get("name").asText());
                    }
                }
            } catch (Exception ignored) {}
        }
        if (names.isEmpty() && b.getCustomerName() != null && !b.getCustomerName().isBlank()) {
            names.add(b.getCustomerName());
        }
        return names;
    }

    private List<String> extractSeatLabels(Booking b) {
        List<String> labels = new ArrayList<>();
        if (b.getSelectedSeatsJson() != null && !b.getSelectedSeatsJson().isBlank()) {
            try {
                com.fasterxml.jackson.databind.JsonNode node = objectMapper.readTree(b.getSelectedSeatsJson());
                if (node.isArray()) {
                    for (com.fasterxml.jackson.databind.JsonNode s : node) {
                        if (s.hasNonNull("unitLabel")) labels.add(s.get("unitLabel").asText());
                        else if (s.hasNonNull("seatLabel")) labels.add(s.get("seatLabel").asText());
                        else if (s.hasNonNull("label")) labels.add(s.get("label").asText());
                    }
                }
            } catch (Exception ignored) {}
        }
        return labels;
    }
}