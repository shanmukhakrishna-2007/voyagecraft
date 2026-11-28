package com.voyagecraft.payment.service;

import com.voyagecraft.payment.entity.PaymentMethod;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Component
public class PaymentGateway {

    @Value("${payment.gateway.razorpay-key-id:}")
    private String razorpayKeyId;

    @Value("${payment.gateway.stripe-secret-key:}")
    private String stripeSecretKey;

    public String authorize(PaymentMethod method) {
        boolean liveProviderConfigured = method == PaymentMethod.CARD
                ? !stripeSecretKey.isBlank()
                : !razorpayKeyId.isBlank();
        if (liveProviderConfigured) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Live provider authorization requires a provider-issued payment token");
        }
        return "VC-SANDBOX-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase();
    }
}
