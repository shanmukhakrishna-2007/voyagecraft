package com.voyagecraft.pkg.controller;

import com.voyagecraft.pkg.dto.PackageDtos.*;
import com.voyagecraft.pkg.entity.SeasonalCampaign;
import com.voyagecraft.pkg.service.TravelPackageService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/packages")
public class PackageController {

    private final TravelPackageService packageService;

    public PackageController(TravelPackageService packageService) {
        this.packageService = packageService;
    }

    @GetMapping
    public List<PackageResponse> list(@RequestParam(required = false) String destination) {
        return packageService.listPackages(destination);
    }

    @GetMapping("/{id}")
    public PackageResponse getDetails(@PathVariable UUID id) {
        return packageService.getPackageDetails(id);
    }

    @GetMapping("/campaigns")
    public List<SeasonalCampaign> campaigns() {
        return packageService.listActiveCampaigns();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PackageResponse create(@Valid @RequestBody CreatePackageRequest request) {
        return packageService.createPackage(request);
    }

    // Internal Saga endpoints called by booking-service
    @PostMapping("/internal/{id}/reserve")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reserveQuota(@PathVariable UUID id, @RequestParam(defaultValue = "1") int count) {
        packageService.incrementBookedCount(id, count);
    }

    @PostMapping("/internal/{id}/release")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void releaseQuota(@PathVariable UUID id, @RequestParam(defaultValue = "1") int count) {
        packageService.decrementBookedCount(id, count);
    }
}