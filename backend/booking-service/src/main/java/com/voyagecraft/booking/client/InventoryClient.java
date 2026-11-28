package com.voyagecraft.booking.client;

import com.voyagecraft.booking.dto.BookingDtos.InventoryReserveRequest;
import com.voyagecraft.booking.dto.BookingDtos.InventoryReserveResponse;
import com.voyagecraft.booking.dto.BookingDtos.InventoryUnitView;
import com.voyagecraft.booking.dto.BookingDtos.InventoryItemView;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.GetMapping;

import java.util.UUID;

@FeignClient(name = "inventory-service")
public interface InventoryClient {

    @GetMapping("/api/inventory/{inventoryId}/units")
    java.util.List<InventoryUnitView> getUnits(@PathVariable("inventoryId") UUID inventoryId);

    @GetMapping("/api/inventory/{inventoryId}")
    InventoryItemView getInventoryItem(@PathVariable("inventoryId") UUID inventoryId);

    @PostMapping("/api/inventory/internal/reserve")
    InventoryReserveResponse reserve(@RequestBody InventoryReserveRequest request);

    @PostMapping("/api/inventory/internal/locks/{lockId}/confirm")
    void confirm(@PathVariable("lockId") UUID lockId);

    @PostMapping("/api/inventory/internal/locks/{lockId}/release")
    void release(@PathVariable("lockId") UUID lockId);
}