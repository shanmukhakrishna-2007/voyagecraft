package com.voyagecraft.admin.controller;

import com.voyagecraft.admin.dto.CreateSupportTicketRequest;
import com.voyagecraft.admin.entity.SupportTicket;
import com.voyagecraft.admin.repository.SupportTicketRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/support/tickets")
public class SupportTicketController {

    private final SupportTicketRepository repository;

    public SupportTicketController(SupportTicketRepository repository) {
        this.repository = repository;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SupportTicket createTicket(@RequestHeader("X-User-Id") UUID userId,
                                      @RequestHeader("X-User-Role") String role,
                                      @Valid @RequestBody CreateSupportTicketRequest request) {
        requireCustomer(role);
        SupportTicket ticket = new SupportTicket();
        ticket.setUserId(userId);
        ticket.setBookingReference(request.bookingReference());
        ticket.setSubject(request.subject().trim());
        ticket.setMessage(request.message().trim());
        return repository.save(ticket);
    }

    @GetMapping
    public List<SupportTicket> customerTickets(@RequestHeader("X-User-Id") UUID userId,
                                               @RequestHeader("X-User-Role") String role) {
        requireCustomer(role);
        return repository.findAllByUserIdOrderByCreatedAtDesc(userId);
    }

    private void requireCustomer(String role) {
        if (!"CUSTOMER".equals(role)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Customer role required");
        }
    }
}
