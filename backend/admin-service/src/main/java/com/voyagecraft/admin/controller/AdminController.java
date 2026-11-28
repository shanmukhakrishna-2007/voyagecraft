package com.voyagecraft.admin.controller;

import com.voyagecraft.admin.dto.AdminDtos.*;
import com.voyagecraft.admin.entity.PromoCode;
import com.voyagecraft.admin.entity.SupportTicket;
import com.voyagecraft.admin.service.AdminGovernanceService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminGovernanceService service;

    public AdminController(AdminGovernanceService service) {
        this.service = service;
    }

    @GetMapping("/dashboard")
    public OpsDashboardSummary dashboard() {
        return service.getOpsDashboard();
    }

    @GetMapping("/promos")
    public List<PromoCode> promos() {
        return service.listPromos();
    }

    @PostMapping("/promos")
    @ResponseStatus(HttpStatus.CREATED)
    public PromoCode createPromo(@RequestHeader("X-User-Id") UUID actorId,
                                 @RequestHeader(value = "X-User-Email", required = false) String email,
                                 @RequestHeader("X-User-Role") String role,
                                 @Valid @RequestBody CreatePromoRequest request) {
        return service.createPromo(actorId, email, role, request);
    }

    @PatchMapping("/promos/{id}/toggle")
    public PromoCode togglePromo(@PathVariable UUID id,
                                 @RequestHeader("X-User-Id") UUID actorId,
                                 @RequestHeader(value = "X-User-Email", required = false) String email,
                                 @RequestHeader("X-User-Role") String role) {
        return service.togglePromo(id, actorId, email, role);
    }

    @GetMapping("/tickets")
    public List<SupportTicket> tickets() {
        return service.listTickets();
    }

    @PatchMapping("/tickets/{id}")
    public SupportTicket resolveTicket(@PathVariable UUID id,
                                       @RequestHeader("X-User-Id") UUID actorId,
                                       @RequestHeader(value = "X-User-Email", required = false) String email,
                                       @RequestHeader("X-User-Role") String role,
                                       @Valid @RequestBody ResolveTicketRequest request) {
        return service.resolveTicket(id, actorId, email, role, request);
    }
    @GetMapping(value = "/bookings/export", produces = "text/csv")
    public org.springframework.http.ResponseEntity<String> exportBookingsCsv() {
        List<Object> bookings = service.getOpsDashboard().recentBookings();
        StringBuilder csv = new StringBuilder("BookingReference,BookingType,Travelers,TotalAmount,Status\n");
        for (Object obj : bookings) {
            if (obj instanceof java.util.Map<?, ?> b) {
                csv.append(b.get("bookingReference")).append(",")
                   .append(b.get("bookingType")).append(",")
                   .append(b.get("travelersCount")).append(",")
                   .append(b.get("totalAmount")).append(",")
                   .append(b.get("status")).append("\n");
            }
        }
        return org.springframework.http.ResponseEntity.ok()
                .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=voyagecraft_bookings.csv")
                .body(csv.toString());
    }
}