package com.voyagecraft.booking.client;

import com.voyagecraft.booking.dto.BookingDtos.PackageDetailsResponse;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.UUID;

@FeignClient(name = "package-service")
public interface PackageClient {

    @GetMapping("/api/packages/{id}")
    PackageDetailsResponse getPackage(@PathVariable("id") UUID id);

    @PostMapping("/api/packages/internal/{id}/reserve")
    void reserveQuota(@PathVariable("id") UUID id, @RequestParam("count") int count);

    @PostMapping("/api/packages/internal/{id}/release")
    void releaseQuota(@PathVariable("id") UUID id, @RequestParam("count") int count);
}