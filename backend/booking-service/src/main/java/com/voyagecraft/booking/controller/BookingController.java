package com.voyagecraft.booking.controller;

import com.voyagecraft.booking.dto.BookingDtos.*;
import com.voyagecraft.booking.service.BookingSagaService;
import com.voyagecraft.booking.service.BookingSseService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    private final BookingSagaService sagaService;
    private final BookingSseService sseService;

    public BookingController(BookingSagaService sagaService, BookingSseService sseService) {
        this.sagaService = sagaService;
        this.sseService = sseService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BookingResponse create(@RequestHeader("X-User-Id") UUID userId,
                                  @RequestHeader(value = "X-User-Email", required = false) String email,
                                  @Valid @RequestBody CreateBookingRequest request) {
        return sagaService.executeBookingSaga(userId, email, request);
    }

    @PostMapping("/verify-ticket")
    public VerifyTicketResponse verifyTicket(
            @RequestHeader(value = "X-User-Role", required = false) String role,
            @RequestHeader(value = "X-User-Email", required = false) String email,
            @RequestBody VerifyTicketRequest request) {
        if (role == null || role.isBlank()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Authentication required"
            );
        }
        if (!"ADMIN".equals(role) && !"SUPER_ADMIN".equals(role)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Admin or Super Admin role required"
            );
        }
        return sagaService.verifyTicket(request, email);
    }

    @PostMapping("/hold")
    @ResponseStatus(HttpStatus.CREATED)
    public SeatHoldResponse hold(@RequestHeader("X-User-Id") UUID userId,
                                 @RequestHeader(value = "X-User-Email", required = false) String email,
                                 @RequestHeader("X-User-Role") String role,
                                 @Valid @RequestBody SeatHoldRequest request) {
        if (!"CUSTOMER".equals(role)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Customer role required"
            );
        }
        return sagaService.createSeatHold(userId, email, request);
    }

    @PostMapping("/holds/{holdId}/release")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void releaseHold(@PathVariable UUID holdId,
                            @RequestHeader("X-User-Id") UUID userId,
                            @RequestHeader(value = "X-User-Email", required = false) String email,
                            @RequestHeader("X-User-Role") String role) {
        sagaService.releaseSeatHold(holdId, userId, email, role);
    }

    @PostMapping("/multi-leg")
    @ResponseStatus(HttpStatus.CREATED)
    public BookingResponse createMultiLeg(@RequestHeader("X-User-Id") UUID userId,
                                          @RequestHeader(value = "X-User-Email", required = false) String email,
                                          @Valid @RequestBody MultiLegBookingRequest request) {
        return sagaService.createMultiLegBooking(userId, email, request);
    }

    @PostMapping("/admin-assisted")
    @ResponseStatus(HttpStatus.CREATED)
    public BookingResponse createAdminAssisted(
            @RequestHeader("X-User-Id") UUID adminId,
            @RequestHeader("X-User-Email") String adminEmail,
            @RequestHeader("X-User-Role") String role,
            @Valid @RequestBody AdminAssistedBookingRequest request) {
        if (!"ADMIN".equals(role) && !"SUPER_ADMIN".equals(role)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Admin role required"
            );
        }
        return sagaService.createAdminAssistedBooking(adminId, adminEmail, request);
    }

    @GetMapping({"", "/my"})
    public List<BookingResponse> myBookings(@RequestHeader("X-User-Id") UUID userId,
                                            @RequestHeader(value = "X-User-Email", required = false) String email) {
        return sagaService.getUserBookings(userId, email);
    }

    @GetMapping("/admin")
    public List<BookingResponse> adminBookings(@RequestHeader("X-User-Role") String role) {
        if (!"ADMIN".equals(role) && !"SUPER_ADMIN".equals(role)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Admin role required"
            );
        }
        return sagaService.getAllBookings();
    }

    @GetMapping("/{id}")
    public BookingResponse getById(@PathVariable UUID id) {
        return sagaService.getById(id);
    }

    @PostMapping("/{id}/cancel")
    public BookingResponse cancel(@PathVariable UUID id,
                                  @RequestHeader("X-User-Id") UUID userId,
                                  @RequestHeader(value = "X-User-Email", required = false) String email,
                                  @RequestHeader("X-User-Role") String role) {
        return sagaService.cancelBooking(id, userId, email, role);
    }

    @GetMapping("/{id}/cancel/preview")
    public CancellationPreviewResponse previewCancellation(
            @PathVariable UUID id,
            @RequestHeader("X-User-Id") UUID userId,
            @RequestHeader(value = "X-User-Email", required = false) String email,
            @RequestHeader("X-User-Role") String role) {
        return sagaService.previewCancellation(id, userId, email, role);
    }

    @PostMapping("/{id}/reschedule")
    public BookingResponse reschedule(@PathVariable UUID id,
                                      @RequestHeader("X-User-Id") UUID userId,
                                      @RequestHeader(value = "X-User-Email", required = false) String email,
                                      @RequestHeader("X-User-Role") String role,
                                      @Valid @RequestBody RescheduleRequest request) {
        return sagaService.rescheduleBooking(id, userId, email, role, request);
    }

    @GetMapping("/pnr/{reference}")
    public BookingResponse findByPnr(@PathVariable String reference,
                                     @RequestHeader("X-User-Id") UUID userId,
                                     @RequestHeader(value = "X-User-Email", required = false) String email,
                                     @RequestHeader("X-User-Role") String role) {
        return sagaService.findByPnr(reference, userId, email, role);
    }

    @GetMapping("/internal/reviews/eligible")
    public boolean isReviewEligible(@RequestParam UUID userId, @RequestParam UUID inventoryId) {
        return sagaService.isReviewEligible(userId, inventoryId);
    }

    @GetMapping(value = "/{id}/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamStatus(@PathVariable UUID id) {
        return sseService.subscribe(id);
    }

    // Internal endpoint called by admin-service
    @GetMapping("/internal/all")
    public List<BookingResponse> allBookings() {
        return sagaService.getAllBookings();
    }
}