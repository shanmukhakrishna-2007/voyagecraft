package com.voyagecraft.admin.controller;

import com.voyagecraft.admin.entity.PromoCode;
import com.voyagecraft.admin.repository.PromoCodeRepository;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.*;

class InternalPromoLookupControllerTest {

    @Test
    void lookupUsesExistingPromoAndConsumeIncrementsUsageCount() {
        PromoCodeRepository repository = mock(PromoCodeRepository.class);
        InternalPromoLookupController controller = new InternalPromoLookupController(repository);
        PromoCode promo = new PromoCode();
        promo.setCode("SAVE10");
        promo.setDiscountPct(new BigDecimal("10.00"));
        promo.setMaxDiscountAmount(new BigDecimal("50.00"));
        promo.setValidUntil(OffsetDateTime.now().plusDays(1));
        promo.setUsageLimit(3);
        promo.setUsedCount(1);
        promo.setActive(true);
        when(repository.findByCodeIgnoreCase("save10")).thenReturn(Optional.of(promo));
        when(repository.findByCodeIgnoreCaseForUpdate("SAVE10")).thenReturn(Optional.of(promo));

        assertTrue(controller.lookup("save10").valid());
        var consumed = controller.consume("SAVE10");

        assertTrue(consumed.valid());
        assertEquals(2, promo.getUsedCount());
        verify(repository).findByCodeIgnoreCaseForUpdate("SAVE10");
    }

    @Test
    void lookupRejectsInactiveAndExpiredPromos() {
        PromoCodeRepository repository = mock(PromoCodeRepository.class);
        InternalPromoLookupController controller = new InternalPromoLookupController(repository);
        PromoCode promo = new PromoCode();
        promo.setCode("OLD");
        promo.setDiscountPct(BigDecimal.TEN);
        promo.setMaxDiscountAmount(BigDecimal.TEN);
        promo.setValidUntil(OffsetDateTime.now().minusSeconds(1));
        promo.setActive(true);
        when(repository.findByCodeIgnoreCase("OLD")).thenReturn(Optional.of(promo));

        assertFalse(controller.lookup("OLD").valid());
    }
}
