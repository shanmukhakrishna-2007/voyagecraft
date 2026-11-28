package com.voyagecraft.payment.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

public record PromoLookupResponse(
        String code,
        boolean valid,
        BigDecimal discountPct,
        BigDecimal maxDiscountAmount,
        OffsetDateTime validUntil,
        String message
) {}
