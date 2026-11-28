package com.voyagecraft.payment.service;

import com.voyagecraft.payment.client.PromoClient;
import com.voyagecraft.payment.dto.PaymentDtos.ChargeRequest;
import com.voyagecraft.payment.dto.PaymentDtos.RefundResponse;
import com.voyagecraft.payment.dto.PromoLookupResponse;
import com.voyagecraft.payment.entity.*;
import com.voyagecraft.payment.repository.LoyaltyWalletRepository;
import com.voyagecraft.payment.repository.RefundRepository;
import com.voyagecraft.payment.repository.TransactionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

    @Mock
    private TransactionRepository transactionRepository;
    @Mock
    private RefundRepository refundRepository;
    @Mock
    private LoyaltyWalletRepository walletRepository;
    @Mock
    private PromoClient promoClient;
    @Mock
    private PaymentGateway paymentGateway;

    private PaymentService service;

    @BeforeEach
    void setUp() {
        service = new PaymentService(transactionRepository, refundRepository, walletRepository,
                promoClient, paymentGateway);
    }

    @Test
    void successfulChargeAppliesPromoCapsLoyaltyAndMasksInstrument() {
        UUID userId = UUID.randomUUID();
        LoyaltyWallet wallet = wallet(userId, "50.00");
        when(transactionRepository.findByIdempotencyKey("charge-1")).thenReturn(Optional.empty());
        when(promoClient.lookup("SAVE10")).thenReturn(
                new PromoLookupResponse("SAVE10", true, new BigDecimal("10.00"),
                        new BigDecimal("50.00"), OffsetDateTime.now().plusDays(1), "valid"));
        when(promoClient.consume("SAVE10")).thenReturn(
                new PromoLookupResponse("SAVE10", true, new BigDecimal("10.00"),
                        new BigDecimal("50.00"), OffsetDateTime.now().plusDays(1), "consumed"));
        when(walletRepository.findByUserIdForUpdate(userId)).thenReturn(Optional.of(wallet));
        when(paymentGateway.authorize(PaymentMethod.CARD)).thenReturn("sandbox-ref");
        when(transactionRepository.save(any(Transaction.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(walletRepository.save(any(LoyaltyWallet.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = service.charge(new ChargeRequest(UUID.randomUUID(), userId, "charge-1",
                new BigDecimal("100.00"), PaymentMethod.CARD, false, "4111 1111 1111 1234",
                null, "save10", new BigDecimal("15.00")));

        assertEquals(new BigDecimal("75.00"), response.amount());
        assertEquals(new BigDecimal("10.00"), response.promoDiscount());
        assertEquals(new BigDecimal("15.00"), response.loyaltyRedeemed());
        assertEquals(new BigDecimal("1.50"), response.loyaltyEarned());
        assertEquals("•••• 1234", response.maskedInstrument());
        assertNotNull(response.gatewayOrderId());
        assertEquals(new BigDecimal("36.50"), wallet.getBalance());
    }

    @Test
    void repeatedChargeReturnsExistingTransactionWithoutRedeemingAgain() {
        Transaction existing = new Transaction();
        existing.setBookingId(UUID.randomUUID());
        existing.setUserId(UUID.randomUUID());
        existing.setAmount(new BigDecimal("25.00"));
        existing.setPaymentMethod(PaymentMethod.UPI);
        existing.setStatus(TransactionStatus.SUCCESS);
        when(transactionRepository.findByIdempotencyKey("same-key")).thenReturn(Optional.of(existing));

        var response = service.charge(new ChargeRequest(existing.getBookingId(), existing.getUserId(),
                "same-key", new BigDecimal("25.00"), PaymentMethod.UPI, false));

        assertEquals(new BigDecimal("25.00"), response.amount());
        verifyNoInteractions(promoClient, walletRepository, paymentGateway);
        verify(transactionRepository, never()).save(any());
    }

    @Test
    void partialRefundIsIdempotentAndDoesNotExceedCharge() {
        UUID bookingId = UUID.randomUUID();
        Transaction transaction = new Transaction();
        transaction.setBookingId(bookingId);
        transaction.setUserId(UUID.randomUUID());
        transaction.setAmount(new BigDecimal("100.00"));
        transaction.setLoyaltyEarned(new BigDecimal("2.00"));
        transaction.setLoyaltyRedeemed(new BigDecimal("10.00"));
        transaction.setStatus(TransactionStatus.SUCCESS);
        when(refundRepository.findByIdempotencyKey("cancel-slab-1"))
                .thenReturn(Optional.empty(), Optional.empty(), Optional.of(refund(transaction, "25.00")));
        when(transactionRepository.findByBookingIdForUpdate(bookingId)).thenReturn(Optional.of(transaction));
        when(refundRepository.findByTransactionId(null)).thenReturn(List.of());
        when(refundRepository.save(any(Refund.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(transactionRepository.save(any(Transaction.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(walletRepository.findByUserIdForUpdate(transaction.getUserId()))
                .thenReturn(Optional.of(wallet(transaction.getUserId(), "20.00")));
        when(walletRepository.save(any(LoyaltyWallet.class))).thenAnswer(invocation -> invocation.getArgument(0));

        RefundResponse first = service.refundByBooking(bookingId, new BigDecimal("25.00"),
                "cancellation slab", "cancel-slab-1", transaction.getUserId());
        RefundResponse repeated = service.refundByBooking(bookingId, new BigDecimal("25.00"),
                "cancellation slab", "cancel-slab-1", transaction.getUserId());

        assertEquals(new BigDecimal("25.00"), first.refundAmount());
        assertEquals(first.refundAmount(), repeated.refundAmount());
        verify(refundRepository, times(1)).save(any(Refund.class));
        verify(transactionRepository, times(1)).findByBookingIdForUpdate(bookingId);
    }

    private LoyaltyWallet wallet(UUID userId, String balance) {
        LoyaltyWallet wallet = new LoyaltyWallet();
        wallet.setUserId(userId);
        wallet.setBalance(new BigDecimal(balance));
        return wallet;
    }

    private Refund refund(Transaction transaction, String amount) {
        Refund refund = new Refund();
        refund.setTransaction(transaction);
        refund.setBookingId(transaction.getBookingId());
        refund.setRefundAmount(new BigDecimal(amount));
        refund.setReason("cancellation slab");
        refund.setIdempotencyKey("cancel-slab-1");
        refund.setStatus(RefundStatus.PROCESSED);
        return refund;
    }
}
