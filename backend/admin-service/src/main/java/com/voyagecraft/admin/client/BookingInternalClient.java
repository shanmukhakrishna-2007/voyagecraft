package com.voyagecraft.admin.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;

import java.util.List;

@FeignClient(name = "booking-service")
public interface BookingInternalClient {

    @GetMapping("/api/bookings/internal/all")
    List<Object> listAllBookings();
}