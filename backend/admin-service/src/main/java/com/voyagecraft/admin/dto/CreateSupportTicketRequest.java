package com.voyagecraft.admin.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateSupportTicketRequest(
        @Size(max = 40) String bookingReference,
        @NotBlank @Size(max = 180) String subject,
        @JsonAlias("description") @NotBlank @Size(max = 10000) String message
) {}
