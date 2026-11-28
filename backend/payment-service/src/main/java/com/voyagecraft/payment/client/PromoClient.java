package com.voyagecraft.payment.client;

import com.voyagecraft.payment.dto.PromoLookupResponse;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;

@FeignClient(name = "admin-service", path = "/internal/promos")
public interface PromoClient {
    @GetMapping("/{code}")
    PromoLookupResponse lookup(@PathVariable("code") String code);

    @PostMapping("/{code}/consume")
    PromoLookupResponse consume(@PathVariable("code") String code);
}
