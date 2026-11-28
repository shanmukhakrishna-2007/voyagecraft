package com.voyagecraft.inventory.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.UUID;

@FeignClient(name = "booking-service")
public interface BookingReviewClient {
    @GetMapping("/api/bookings/internal/reviews/eligible")
    boolean isEligible(@RequestParam("userId") UUID userId,
                       @RequestParam("inventoryId") UUID inventoryId);
}
