package com.voyagecraft.payment.service;

import com.voyagecraft.payment.client.PromoClient;
import com.voyagecraft.payment.dto.PaymentDtos.*;
import com.voyagecraft.payment.dto.PromoLookupResponse;
import com.voyagecraft.payment.entity.*;
import com.voyagecraft.payment.repository.LoyaltyWalletRepository;
import com.voyagecraft.payment.repository.RefundRepository;
import com.voyagecraft.payment.repository.TransactionRepository;
import feign.FeignException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class PaymentService {

    private static final BigDecimal LOYALTY_EARN_RATE = new BigDecimal("0.02");
    private static final BigDecimal MAX_LOYALTY_REDEMPTION_RATE = new BigDecimal("0.20");
    private static final BigDecimal ZERO = new BigDecimal("0.00");

    private final TransactionRepository txnRepo;
    private final RefundRepository refundRepo;
    private final LoyaltyWalletRepository walletRepo;
    private final PromoClient promoClient;
    private final PaymentGateway paymentGateway;

    public PaymentService(TransactionRepository txnRepo, RefundRepository refundRepo,
                          LoyaltyWalletRepository walletRepo, PromoClient promoClient,
                          PaymentGateway paymentGateway) {
        this.txnRepo = txnRepo;
        this.refundRepo = refundRepo;
        this.walletRepo = walletRepo;
        this.promoClient = promoClient;
        this.paymentGateway = paymentGateway;
    }

    @Transactional
    public TransactionResponse charge(ChargeRequest req) {
        Optional<Transaction> existing = txnRepo.findByIdempotencyKey(req.idempotencyKey());
        if (existing.isPresent()) {
            if (!existing.get().getBookingId().equals(req.bookingId())
                    || !existing.get().getUserId().equals(req.userId())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Idempotency key was already used for a different payment");
            }
            return toResponse(existing.get());
        }

        BigDecimal originalAmount = currencyAmount(req.amount());
        BigDecimal promoDiscount = ZERO;
        String promoCode = normalizePromoCode(req.promoCode());
        if (promoCode != null) {
            PromoValidationResponse validation = validatePromo(promoCode, originalAmount);
            if (!validation.valid()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, validation.message());
            }
            promoDiscount = validation.discountAmount();
        }

        BigDecimal discountedAmount = originalAmount.subtract(promoDiscount);
        BigDecimal redemption = req.loyaltyRedemptionAmount() == null
                ? ZERO : currencyAmount(req.loyaltyRedemptionAmount());
        if (redemption.signum() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Loyalty redemption cannot be negative");
        }

        BigDecimal redemptionLimit = discountedAmount.multiply(MAX_LOYALTY_REDEMPTION_RATE)
                .setScale(2, RoundingMode.DOWN);
        if (redemption.compareTo(redemptionLimit) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Loyalty redemption cannot exceed 20% of the discounted amount");
        }

        LoyaltyWallet wallet = null;
        if (redemption.signum() > 0) {
            wallet = walletRepo.findByUserIdForUpdate(req.userId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Insufficient loyalty balance"));
            if (wallet.getBalance().compareTo(redemption) < 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Insufficient loyalty balance");
            }
        }

        BigDecimal payableAmount = discountedAmount.subtract(redemption);
        Transaction txn = new Transaction();
        txn.setBookingId(req.bookingId());
        txn.setUserId(req.userId());
        txn.setIdempotencyKey(req.idempotencyKey());
        txn.setAmount(payableAmount);
        txn.setCurrency("INR");
        txn.setPaymentMethod(req.paymentMethod());
        txn.setGatewayOrderId(normalizeGatewayOrderId(req.gatewayOrderId()));
        txn.setMaskedInstrument(maskInstrument(req.maskedInstrument()));
        txn.setPromoCode(promoCode);
        txn.setPromoDiscount(promoDiscount);
        txn.setLoyaltyRedeemed(redemption);

        if (req.simulateFailure()) {
            txn.setStatus(TransactionStatus.FAILED);
            txn.setFailureReason("Simulated payment gateway decline (Saga rollback test)");
        } else {
            txn.setGatewayRef(paymentGateway.authorize(req.paymentMethod()));
            txn.setStatus(TransactionStatus.SUCCESS);
            BigDecimal earned = payableAmount.multiply(LOYALTY_EARN_RATE).setScale(2, RoundingMode.HALF_UP);
            txn.setLoyaltyEarned(earned);
            if (wallet == null) {
                wallet = walletRepo.findByUserIdForUpdate(req.userId()).orElseGet(() -> {
                    LoyaltyWallet newWallet = new LoyaltyWallet();
                    newWallet.setUserId(req.userId());
                    newWallet.setBalance(ZERO);
                    return newWallet;
                });
            }
            wallet.setBalance(wallet.getBalance().subtract(redemption).add(earned));
            walletRepo.save(wallet);
        }

        Transaction saved = txnRepo.save(txn);
        if (saved.getStatus() == TransactionStatus.SUCCESS && promoCode != null) {
            consumePromo(promoCode);
        }
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public PromoValidationResponse validatePromo(String code, BigDecimal amount) {
        String normalizedCode = normalizePromoCode(code);
        if (normalizedCode == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Promo code is required");
        }
        if (!normalizedCode.matches("[A-Z0-9_-]{1,40}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Promo code format is invalid");
        }

        PromoLookupResponse promo;
        try {
            promo = promoClient.lookup(normalizedCode);
        } catch (FeignException exception) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Promo validation service is unavailable");
        }

        BigDecimal baseAmount = currencyAmount(amount);
        if (promo == null || !promo.valid()) {
            return new PromoValidationResponse(normalizedCode, false, null, ZERO, baseAmount,
                    promo == null ? "Promo code is unavailable" : promo.message());
        }
        if (promo.discountPct() == null || promo.maxDiscountAmount() == null
                || promo.discountPct().signum() < 0
                || promo.discountPct().compareTo(new BigDecimal("100")) > 0
                || promo.maxDiscountAmount().signum() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Promo configuration is invalid");
        }
        BigDecimal percentageDiscount = baseAmount.multiply(promo.discountPct())
                .divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
        BigDecimal discount = percentageDiscount.min(currencyAmount(promo.maxDiscountAmount()));
        return new PromoValidationResponse(normalizedCode, true, promo.discountPct(), discount,
                baseAmount.subtract(discount), "Promo code applied");
    }

    private void consumePromo(String code) {
        try {
            PromoLookupResponse response = promoClient.consume(code);
            if (response == null || !response.valid()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        response == null ? "Promo code could not be applied" : response.message());
            }
        } catch (FeignException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Promo code is no longer available");
        }
    }

    @Transactional
    public RefundResponse refundByBooking(UUID bookingId, String reason) {
        return refundByBooking(bookingId, null, reason, "internal-full:" + bookingId, null);
    }

    @Transactional
    public RefundResponse refundByBooking(UUID bookingId, BigDecimal amount, String reason,
                                          String idempotencyKey, UUID requestingUserId) {
        String normalizedReason = reason == null || reason.isBlank()
                ? "Customer / Saga cancellation" : reason.trim();
        String key = idempotencyKey == null || idempotencyKey.isBlank()
                ? generatedRefundKey(bookingId, amount, normalizedReason)
                : idempotencyKey.trim();
        Optional<Refund> prior = refundRepo.findByIdempotencyKey(key);
        if (prior.isPresent()) {
            return existingRefund(prior.get(), bookingId, amount, requestingUserId);
        }

        Transaction txn = txnRepo.findByBookingIdForUpdate(bookingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Transaction not found for booking"));
        if (requestingUserId != null && !requestingUserId.equals(txn.getUserId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found for booking");
        }
        prior = refundRepo.findByIdempotencyKey(key);
        if (prior.isPresent()) {
            return existingRefund(prior.get(), bookingId, amount, requestingUserId);
        }
        if (txn.getStatus() != TransactionStatus.SUCCESS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Only successful transactions can be refunded");
        }

        List<Refund> previousRefunds = refundRepo.findByTransactionId(txn.getId());
        BigDecimal alreadyRefunded = previousRefunds.stream()
                .filter(refund -> refund.getStatus() != RefundStatus.FAILED)
                .map(Refund::getRefundAmount)
                .reduce(ZERO, BigDecimal::add);
        BigDecimal remaining = txn.getAmount().subtract(alreadyRefunded);
        BigDecimal refundAmount = amount == null ? remaining : currencyAmount(amount);
        if (refundAmount.signum() <= 0 || refundAmount.compareTo(remaining) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Refund amount must be positive and no greater than the remaining refundable amount");
        }

        Refund refund = new Refund();
        refund.setTransaction(txn);
        refund.setBookingId(bookingId);
        refund.setRefundAmount(refundAmount);
        refund.setReason(normalizedReason);
        refund.setIdempotencyKey(key);
        refund.setStatus(RefundStatus.PROCESSED);
        refund = refundRepo.save(refund);

        BigDecimal cumulativeRefund = alreadyRefunded.add(refundAmount);
        if (cumulativeRefund.compareTo(txn.getAmount()) >= 0) {
            txn.setStatus(TransactionStatus.REFUNDED);
        }
        txnRepo.save(txn);
        reverseLoyaltyForRefund(txn, alreadyRefunded, cumulativeRefund);

        return toRefundResponse(refund);
    }

    public LoyaltyWalletResponse getWallet(UUID userId) {
        BigDecimal balance = walletRepo.findByUserId(userId)
                .map(LoyaltyWallet::getBalance).orElse(ZERO);
        return new LoyaltyWalletResponse(userId, balance);
    }

    public List<TransactionResponse> getUserTransactions(UUID userId) {
        return txnRepo.findByUserIdOrderByCreatedAtDesc(userId).stream().map(this::toResponse).toList();
    }

    public List<TransactionResponse> getAllTransactions() {
        return txnRepo.findAll().stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<RefundResponse> getAllRefunds() {
        return refundRepo.findAll().stream().map(this::toRefundResponse).toList();
    }

    private void reverseLoyaltyForRefund(Transaction txn, BigDecimal previouslyRefunded,
                                         BigDecimal cumulativelyRefunded) {
        BigDecimal earned = zeroIfNull(txn.getLoyaltyEarned());
        BigDecimal redeemed = zeroIfNull(txn.getLoyaltyRedeemed());
        if (earned.signum() == 0 && redeemed.signum() == 0) {
            return;
        }
        LoyaltyWallet wallet = walletRepo.findByUserIdForUpdate(txn.getUserId()).orElseGet(() -> {
            LoyaltyWallet newWallet = new LoyaltyWallet();
            newWallet.setUserId(txn.getUserId());
            newWallet.setBalance(ZERO);
            return newWallet;
        });

        BigDecimal oldRatio = previouslyRefunded.divide(txn.getAmount(), 8, RoundingMode.HALF_UP);
        BigDecimal newRatio = cumulativelyRefunded.divide(txn.getAmount(), 8, RoundingMode.HALF_UP);
        BigDecimal oldEarnedReversal = earned.multiply(oldRatio).setScale(2, RoundingMode.HALF_UP);
        BigDecimal newEarnedReversal = cumulativelyRefunded.compareTo(txn.getAmount()) >= 0
                ? earned : earned.multiply(newRatio).setScale(2, RoundingMode.HALF_UP);
        BigDecimal oldRedemptionRestore = redeemed.multiply(oldRatio).setScale(2, RoundingMode.HALF_UP);
        BigDecimal newRedemptionRestore = cumulativelyRefunded.compareTo(txn.getAmount()) >= 0
                ? redeemed : redeemed.multiply(newRatio).setScale(2, RoundingMode.HALF_UP);
        wallet.setBalance(wallet.getBalance()
                .subtract(newEarnedReversal.subtract(oldEarnedReversal))
                .add(newRedemptionRestore.subtract(oldRedemptionRestore)));
        walletRepo.save(wallet);
    }

    private RefundResponse existingRefund(Refund refund, UUID bookingId, BigDecimal requestedAmount,
                                          UUID requestingUserId) {
        if (!bookingId.equals(refund.getBookingId())
                || (requestedAmount != null && currencyAmount(requestedAmount).compareTo(refund.getRefundAmount()) != 0)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Refund idempotency key was already used for a different request");
        }
        if (requestingUserId != null && !requestingUserId.equals(refund.getTransaction().getUserId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found for booking");
        }
        return toRefundResponse(refund);
    }

    private String generatedRefundKey(UUID bookingId, BigDecimal amount, String reason) {
        String value = bookingId + "|" + (amount == null ? "FULL" : currencyAmount(amount).toPlainString())
                + "|" + reason;
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8));
            return "refund:" + HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }

    private String normalizePromoCode(String code) {
        return code == null || code.isBlank() ? null : code.trim().toUpperCase(java.util.Locale.ROOT);
    }

    private String normalizeGatewayOrderId(String orderId) {
        if (orderId != null && orderId.matches("[A-Za-z0-9_-]{1,100}")) {
            return orderId;
        }
        return "VC-ORDER-" + UUID.randomUUID().toString().toUpperCase();
    }

    private String maskInstrument(String instrument) {
        if (instrument == null || instrument.isBlank()) {
            return null;
        }
        String value = instrument.trim();
        int at = value.indexOf('@');
        if (at > 0) {
            String localPart = value.substring(0, at);
            String domain = value.substring(at + 1);
            if (domain.isBlank() || domain.length() > 60 || value.length() > 80) {
                return "••••";
            }
            return localPart.substring(0, 1) + "****@" + domain;
        }
        String digits = value.replaceAll("\\D", "");
        return digits.length() >= 4 ? "•••• " + digits.substring(digits.length() - 4) : "••••";
    }

    private BigDecimal currencyAmount(BigDecimal amount) {
        if (amount == null) {
            return ZERO;
        }
        return amount.setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal zeroIfNull(BigDecimal amount) {
        return amount == null ? ZERO : amount;
    }

    private RefundResponse toRefundResponse(Refund refund) {
        return new RefundResponse(refund.getId(), refund.getTransaction().getId(), refund.getBookingId(),
                refund.getRefundAmount(), refund.getReason(), refund.getStatus(), refund.getCreatedAt());
    }

    private TransactionResponse toResponse(Transaction t) {
        return new TransactionResponse(
                t.getId(), t.getBookingId(), t.getUserId(), t.getAmount(),
                t.getCurrency(), t.getPaymentMethod(), t.getGatewayRef(), t.getGatewayOrderId(),
                t.getMaskedInstrument(), t.getPromoCode(), zeroIfNull(t.getPromoDiscount()),
                zeroIfNull(t.getLoyaltyRedeemed()), zeroIfNull(t.getLoyaltyEarned()),
                t.getStatus(), t.getFailureReason(), t.getCreatedAt()
        );
    }
}
