package com.voyagecraft.booking.service;

import com.voyagecraft.booking.entity.BookingStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

@Service
public class BookingSseService {

    private final Map<UUID, List<SseEmitter>> emittersByBooking = new ConcurrentHashMap<>();

    public SseEmitter subscribe(UUID bookingId) {
        SseEmitter emitter = new SseEmitter(0L);
        emittersByBooking.computeIfAbsent(bookingId, k -> new CopyOnWriteArrayList<>()).add(emitter);
        emitter.onCompletion(() -> remove(bookingId, emitter));
        emitter.onTimeout(() -> remove(bookingId, emitter));
        emitter.onError(e -> remove(bookingId, emitter));
        return emitter;
    }

    public void pushStatus(UUID bookingId, BookingStatus status, String message) {
        List<SseEmitter> list = emittersByBooking.get(bookingId);
        if (list == null) return;
        for (SseEmitter emitter : list) {
            try {
                emitter.send(SseEmitter.event()
                        .name("booking-status")
                        .data(Map.of("bookingId", bookingId, "status", status.name(), "message", message)));
            } catch (IOException ex) {
                remove(bookingId, emitter);
            }
        }
    }

    private void remove(UUID bookingId, SseEmitter emitter) {
        List<SseEmitter> list = emittersByBooking.get(bookingId);
        if (list != null) list.remove(emitter);
    }
}