package com.voyagecraft.payment.controller;

import com.voyagecraft.payment.dto.PaymentDtos.*;
import com.voyagecraft.payment.service.PaymentService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TransactionResponse pay(@RequestHeader("X-User-Id") UUID userId,
                                   @Valid @RequestBody PaymentRequest request) {
        return paymentService.charge(new ChargeRequest(request.bookingId(), userId,
                request.idempotencyKey(), request.amount(), request.paymentMethod(), false,
                request.maskedInstrument(), request.gatewayOrderId(), request.promoCode(),
                request.loyaltyRedemptionAmount()));
    }

    @GetMapping({"", "/my"})
    public List<TransactionResponse> myTransactions(@RequestHeader("X-User-Id") UUID userId) {
        return paymentService.getUserTransactions(userId);
    }

    @GetMapping("/admin")
    public List<TransactionResponse> allTransactions(@RequestHeader("X-User-Role") String role) {
        requireAdmin(role);
        return paymentService.getAllTransactions();
    }

    @GetMapping("/admin/refunds")
    public List<RefundResponse> allRefunds(@RequestHeader("X-User-Role") String role) {
        requireAdmin(role);
        return paymentService.getAllRefunds();
    }

    @PostMapping("/refund")
    public RefundResponse refund(@RequestHeader("X-User-Id") UUID userId,
                                 @Valid @RequestBody RefundRequest request) {
        return paymentService.refundByBooking(request.bookingId(), request.amount(), request.reason(),
                request.idempotencyKey(), userId);
    }

    @PostMapping("/promos/validate")
    public PromoValidationResponse validatePromo(@Valid @RequestBody PromoValidationRequest request) {
        return paymentService.validatePromo(request.code(), request.amount());
    }

    @GetMapping("/wallet")
    public LoyaltyWalletResponse wallet(@RequestHeader("X-User-Id") UUID userId) {
        return paymentService.getWallet(userId);
    }

    // Internal endpoints called by booking-service Saga & admin-service
    @PostMapping("/internal/charge")
    public TransactionResponse charge(@Valid @RequestBody ChargeRequest request) {
        return paymentService.charge(request);
    }

    @PostMapping("/internal/refund/{bookingId}")
    public RefundResponse refund(@PathVariable UUID bookingId,
                                 @RequestParam(required = false) java.math.BigDecimal amount,
                                 @RequestParam(required = false) String reason) {
        if (amount == null) {
            return paymentService.refundByBooking(bookingId, reason);
        }
        return paymentService.refundByBooking(bookingId, amount, reason,
                null, null);
    }

    @GetMapping("/internal/all")
    public List<TransactionResponse> allTransactions() {
        return paymentService.getAllTransactions();
    }

    private void requireAdmin(String role) {
        if (!"ADMIN".equals(role) && !"SUPER_ADMIN".equals(role)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Admin role required"
            );
        }
    }
}