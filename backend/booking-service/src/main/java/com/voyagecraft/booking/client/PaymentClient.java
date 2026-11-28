package com.voyagecraft.booking.client;

import com.voyagecraft.booking.dto.BookingDtos.PaymentChargeRequest;
import com.voyagecraft.booking.dto.BookingDtos.PaymentChargeResponse;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.UUID;

@FeignClient(name = "payment-service")
public interface PaymentClient {

    @PostMapping("/api/payments/internal/charge")
    PaymentChargeResponse charge(@RequestBody PaymentChargeRequest request);

    @PostMapping("/api/payments/internal/refund/{bookingId}")
    void refund(@PathVariable("bookingId") UUID bookingId, @RequestParam("reason") String reason);

    @PostMapping("/api/payments/internal/refund/{bookingId}")
    void refundPartial(@PathVariable("bookingId") UUID bookingId,
                       @RequestParam("amount") java.math.BigDecimal amount,
                       @RequestParam("reason") String reason);
}