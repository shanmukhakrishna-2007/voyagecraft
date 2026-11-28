package com.voyagecraft.notification.controller;

import com.voyagecraft.notification.dto.NotificationDtos.SendNotificationRequest;
import com.voyagecraft.notification.dto.NotificationDtos.SendEmailRequest;
import com.voyagecraft.notification.entity.Notification;
import com.voyagecraft.notification.service.NotificationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService service;

    public NotificationController(NotificationService service) {
        this.service = service;
    }

    @GetMapping({"", "/my"})
    public List<Notification> myNotifications(@RequestHeader("X-User-Id") UUID userId,
                                              @RequestHeader(value = "X-User-Email", required = false) String email) {
        return service.getForUser(userId, email);
    }

    @PatchMapping("/{id}/read")
    public Map<String, Object> markRead(@PathVariable UUID id) {
        return service.markRead(id);
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream() {
        return service.subscribe();
    }

    // Admin Delay Alert / SuperAdmin Broadcast / Internal Booking Alerts
    @PostMapping("/broadcast")
    @ResponseStatus(HttpStatus.CREATED)
    public Notification broadcast(@RequestHeader("X-User-Role") String role,
                                  @Valid @RequestBody SendNotificationRequest req) {
        if (!("ADMIN".equals(role) || "SUPER_ADMIN".equals(role))) {
            throw new org.springframework.web.server.ResponseStatusException(HttpStatus.FORBIDDEN, "Admin role required");
        }
        return service.send(req);
    }

    @PostMapping("/internal/send")
    @ResponseStatus(HttpStatus.CREATED)
    public Notification sendInternal(@Valid @RequestBody SendNotificationRequest req) {
        return service.send(req);
    }

    @PostMapping("/internal/email")
    public Map<String, Boolean> sendInternalEmail(@Valid @RequestBody SendEmailRequest request) {
        return Map.of("sent", service.sendEmail(
                request.recipientEmail(), request.subject(), request.body()
        ));
    }
}