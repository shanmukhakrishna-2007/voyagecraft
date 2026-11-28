package com.voyagecraft.inventory.service;

import com.voyagecraft.inventory.dto.InventoryDtos.CapacityEvent;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;

@Service
public class InventorySseService {

    private final List<SseEmitter> emitters = new CopyOnWriteArrayList<>();

    public SseEmitter subscribe() {
        SseEmitter emitter = new SseEmitter(0L);
        emitters.add(emitter);
        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> emitters.remove(emitter));
        emitter.onError(e -> emitters.remove(emitter));
        return emitter;
    }

    public void broadcastCapacity(CapacityEvent event) {
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().name("capacity-update").data(event));
            } catch (IOException ex) {
                emitters.remove(emitter);
            }
        }
    }

    public void broadcastUnitUpdate(UUID inventoryId, int availableUnits) {
        Map<String, Object> payload = Map.of(
                "inventoryId", inventoryId,
                "availableUnits", availableUnits
        );
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().name("capacity-update").data(payload));
            } catch (IOException ex) {
                emitters.remove(emitter);
            }
        }
    }
}