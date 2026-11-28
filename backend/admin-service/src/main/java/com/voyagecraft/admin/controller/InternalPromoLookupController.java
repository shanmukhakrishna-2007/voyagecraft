package com.voyagecraft.admin.controller;

import com.voyagecraft.admin.dto.PromoLookupResponse;
import com.voyagecraft.admin.entity.PromoCode;
import com.voyagecraft.admin.repository.PromoCodeRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;

@RestController
@RequestMapping("/internal/promos")
public class InternalPromoLookupController {

    private final PromoCodeRepository promoCodeRepository;

    public InternalPromoLookupController(PromoCodeRepository promoCodeRepository) {
        this.promoCodeRepository = promoCodeRepository;
    }

    @GetMapping("/{code}")
    public PromoLookupResponse lookup(@PathVariable String code) {
        PromoCode promo = promoCodeRepository.findByCodeIgnoreCase(code).orElse(null);
        return toResponse(code, promo);
    }

    @PostMapping("/{code}/consume")
    @Transactional
    public PromoLookupResponse consume(@PathVariable String code) {
        PromoCode promo = promoCodeRepository.findByCodeIgnoreCaseForUpdate(code).orElse(null);
        PromoLookupResponse response = toResponse(code, promo);
        if (!response.valid()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, response.message());
        }
        promo.setUsedCount(promo.getUsedCount() + 1);
        return toResponse(code, promo);
    }

    private PromoLookupResponse toResponse(String code, PromoCode promo) {
        if (promo == null) {
            return new PromoLookupResponse(code, false, null, null, null, "Promo code not found");
        }
        boolean valid = promo.isActive()
                && promo.getValidUntil().isAfter(OffsetDateTime.now())
                && promo.getUsedCount() < promo.getUsageLimit();
        String message = !promo.isActive() ? "Promo code is inactive"
                : !promo.getValidUntil().isAfter(OffsetDateTime.now()) ? "Promo code has expired"
                : promo.getUsedCount() >= promo.getUsageLimit() ? "Promo code usage limit reached"
                : "Promo code is valid";
        return new PromoLookupResponse(promo.getCode(), valid, promo.getDiscountPct(),
                promo.getMaxDiscountAmount(), promo.getValidUntil(), message);
    }
}
