package com.voyagecraft.booking.client;

import com.voyagecraft.booking.dto.BookingDtos.SendBookingNotificationRequest;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

@FeignClient(name = "notification-service")
public interface NotificationClient {

    @PostMapping("/api/notifications/internal/send")
    void send(@RequestBody SendBookingNotificationRequest request);
}
