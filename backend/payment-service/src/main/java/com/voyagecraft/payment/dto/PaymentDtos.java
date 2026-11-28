package com.voyagecraft.payment.dto;

import com.voyagecraft.payment.entity.PaymentMethod;
import com.voyagecraft.payment.entity.RefundStatus;
import com.voyagecraft.payment.entity.TransactionStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

public class PaymentDtos {

    public record ChargeRequest(
            @NotNull UUID bookingId,
            @NotNull UUID userId,
            @NotBlank @Size(max = 128) String idempotencyKey,
            @NotNull @DecimalMin("0.01") BigDecimal amount,
            @NotNull PaymentMethod paymentMethod,
            boolean simulateFailure,
            String maskedInstrument,
            String gatewayOrderId,
            String promoCode,
            @DecimalMin("0.00") BigDecimal loyaltyRedemptionAmount
    ) {
        public ChargeRequest(UUID bookingId, UUID userId, String idempotencyKey, BigDecimal amount,
                             PaymentMethod paymentMethod, boolean simulateFailure) {
            this(bookingId, userId, idempotencyKey, amount, paymentMethod, simulateFailure,
                    null, null, null, null);
        }
    }

    public record PaymentRequest(
            @NotNull UUID bookingId,
            @NotBlank @Size(max = 128) String idempotencyKey,
            @NotNull @DecimalMin("0.01") BigDecimal amount,
            @NotNull PaymentMethod paymentMethod,
            String maskedInstrument,
            String gatewayOrderId,
            String promoCode,
            @DecimalMin("0.00") BigDecimal loyaltyRedemptionAmount
    ) {}

    public record RefundRequest(
            @NotNull UUID bookingId,
            @NotNull @DecimalMin("0.01") BigDecimal amount,
            @Size(max = 255) String reason,
            @Size(max = 128) String idempotencyKey
    ) {}

    public record PromoValidationRequest(
            @NotBlank String code,
            @NotNull @DecimalMin("0.01") BigDecimal amount
    ) {}

    public record PromoValidationResponse(
            String code,
            boolean valid,
            BigDecimal discountPct,
            BigDecimal discountAmount,
            BigDecimal finalAmount,
            String message
    ) {}

    public record LoyaltyWalletResponse(UUID userId, BigDecimal balance) {}

    public record TransactionResponse(
            UUID id,
            UUID bookingId,
            UUID userId,
            BigDecimal amount,
            String currency,
            PaymentMethod paymentMethod,
            String gatewayRef,
            String gatewayOrderId,
            String maskedInstrument,
            String promoCode,
            BigDecimal promoDiscount,
            BigDecimal loyaltyRedeemed,
            BigDecimal loyaltyEarned,
            TransactionStatus status,
            String failureReason,
            OffsetDateTime createdAt
    ) {}

    public record RefundResponse(
            UUID id,
            UUID transactionId,
            UUID bookingId,
            BigDecimal refundAmount,
            String reason,
            RefundStatus status,
            OffsetDateTime createdAt
    ) {}
}