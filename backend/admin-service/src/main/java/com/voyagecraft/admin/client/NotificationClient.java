package com.voyagecraft.admin.client;

import com.voyagecraft.admin.dto.AdminDtos.BroadcastRequest;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

@FeignClient(name = "notification-service")
public interface NotificationClient {

    @PostMapping("/api/notifications/internal/send")
    Object sendBroadcast(@RequestBody BroadcastRequest request);
}