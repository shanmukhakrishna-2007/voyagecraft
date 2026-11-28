package com.voyagecraft.booking.client;

import com.voyagecraft.booking.dto.BookingDtos.CustomerProfileResponse;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

@FeignClient(name = "auth-service")
public interface AuthClient {

    @GetMapping("/internal/users/by-email")
    CustomerProfileResponse findCustomerByEmail(@RequestParam("email") String email);
}
