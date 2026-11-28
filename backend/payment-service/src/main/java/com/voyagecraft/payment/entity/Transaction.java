package com.voyagecraft.payment.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "transactions")
public class Transaction {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "booking_id", nullable = false)
    private UUID bookingId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "idempotency_key", nullable = false, unique = true, length = 128)
    private String idempotencyKey;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, length = 3)
    private String currency = "INR";

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false, length = 30)
    private PaymentMethod paymentMethod;

    @Column(name = "gateway_ref", length = 100)
    private String gatewayRef;

    @Column(name = "gateway_order_id", length = 100)
    private String gatewayOrderId;

    @Column(name = "masked_instrument", length = 80)
    private String maskedInstrument;

    @Column(name = "promo_code", length = 40)
    private String promoCode;

    @Column(name = "promo_discount", nullable = false, precision = 10, scale = 2,
            columnDefinition = "numeric(10,2) default 0.00")
    private BigDecimal promoDiscount = BigDecimal.ZERO;

    @Column(name = "loyalty_redeemed", nullable = false, precision = 10, scale = 2,
            columnDefinition = "numeric(10,2) default 0.00")
    private BigDecimal loyaltyRedeemed = BigDecimal.ZERO;

    @Column(name = "loyalty_earned", nullable = false, precision = 10, scale = 2,
            columnDefinition = "numeric(10,2) default 0.00")
    private BigDecimal loyaltyEarned = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TransactionStatus status;

    @Column(name = "failure_reason", length = 255)
    private String failureReason;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public UUID getId() { return id; }
    public UUID getBookingId() { return bookingId; }
    public void setBookingId(UUID bookingId) { this.bookingId = bookingId; }
    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }
    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public PaymentMethod getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(PaymentMethod paymentMethod) { this.paymentMethod = paymentMethod; }
    public String getGatewayRef() { return gatewayRef; }
    public void setGatewayRef(String gatewayRef) { this.gatewayRef = gatewayRef; }
    public String getGatewayOrderId() { return gatewayOrderId; }
    public void setGatewayOrderId(String gatewayOrderId) { this.gatewayOrderId = gatewayOrderId; }
    public String getMaskedInstrument() { return maskedInstrument; }
    public void setMaskedInstrument(String maskedInstrument) { this.maskedInstrument = maskedInstrument; }
    public String getPromoCode() { return promoCode; }
    public void setPromoCode(String promoCode) { this.promoCode = promoCode; }
    public BigDecimal getPromoDiscount() { return promoDiscount; }
    public void setPromoDiscount(BigDecimal promoDiscount) { this.promoDiscount = promoDiscount; }
    public BigDecimal getLoyaltyRedeemed() { return loyaltyRedeemed; }
    public void setLoyaltyRedeemed(BigDecimal loyaltyRedeemed) { this.loyaltyRedeemed = loyaltyRedeemed; }
    public BigDecimal getLoyaltyEarned() { return loyaltyEarned; }
    public void setLoyaltyEarned(BigDecimal loyaltyEarned) { this.loyaltyEarned = loyaltyEarned; }
    public TransactionStatus getStatus() { return status; }
    public void setStatus(TransactionStatus status) { this.status = status; }
    public String getFailureReason() { return failureReason; }
    public void setFailureReason(String failureReason) { this.failureReason = failureReason; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}