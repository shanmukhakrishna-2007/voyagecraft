package com.voyagecraft.notification.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public class NotificationDtos {

    public record SendNotificationRequest(
            UUID userId,
            String recipientEmail,
            @NotBlank String category,
            @NotBlank String title,
            @NotBlank String message
    ) {}

    public record SendEmailRequest(
            @Email @NotBlank @Size(max = 180) String recipientEmail,
            @NotBlank @Size(max = 160) String subject,
            @NotBlank @Size(max = 10000) String body
    ) {}
}