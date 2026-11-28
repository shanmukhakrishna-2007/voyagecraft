package com.voyagecraft.pkg.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.voyagecraft.pkg.client.InventoryClient;
import com.voyagecraft.pkg.dto.PackageDtos.*;
import com.voyagecraft.pkg.entity.*;
import com.voyagecraft.pkg.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.UUID;

@Service
public class TravelPackageService {

    private final TravelPackageRepository packageRepo;
    private final PackageLegRepository legRepo;
    private final SeasonalCampaignRepository campaignRepo;
    private final InventoryClient inventoryClient;
    private final ObjectMapper objectMapper;

    public TravelPackageService(TravelPackageRepository packageRepo,
                                PackageLegRepository legRepo,
                                SeasonalCampaignRepository campaignRepo,
                                InventoryClient inventoryClient,
                                ObjectMapper objectMapper) {
        this.packageRepo = packageRepo;
        this.legRepo = legRepo;
        this.campaignRepo = campaignRepo;
        this.inventoryClient = inventoryClient;
        this.objectMapper = objectMapper;
    }

    public List<PackageResponse> listPackages(String destination) {
        List<TravelPackage> list = (destination != null && !destination.isBlank())
                ? packageRepo.findByDestinationContainingIgnoreCaseAndStatusNot(destination, PackageStatus.ARCHIVED)
                : packageRepo.findByStatusNot(PackageStatus.ARCHIVED);
        return list.stream().map(pkg -> toResponse(pkg, false)).toList();
    }

    public PackageResponse getPackageDetails(UUID id) {
        TravelPackage pkg = findPackage(id);
        return toResponse(pkg, true);
    }

    public List<SeasonalCampaign> listActiveCampaigns() {
        return campaignRepo.findByActiveTrue();
    }

    @Transactional
    public PackageResponse createPackage(CreatePackageRequest req) {
        if (packageRepo.existsBySlug(req.slug())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Package slug already exists");
        }
        BigDecimal discount = req.discountPct() != null ? req.discountPct() : BigDecimal.ZERO;
        BigDecimal multiplier = BigDecimal.ONE.subtract(discount.divide(BigDecimal.valueOf(100), 4, RoundingMode.HALF_UP));
        BigDecimal finalPrice = req.basePrice().multiply(multiplier).setScale(2, RoundingMode.HALF_UP);

        TravelPackage pkg = new TravelPackage();
        pkg.setSlug(req.slug());
        pkg.setTitle(req.title());
        pkg.setDestination(req.destination());
        pkg.setSummary(req.summary());
        pkg.setCoverImageUrl(req.coverImageUrl());
        pkg.setGalleryImagesJson(writeGallery(req.placeGallery()));
        pkg.setDurationDays(req.durationDays());
        pkg.setBasePrice(req.basePrice());
        pkg.setDiscountPct(discount);
        pkg.setFinalPrice(finalPrice);
        pkg.setMaxCapacity(req.maxCapacity());
        pkg.setStatus(discount.compareTo(BigDecimal.ZERO) > 0 ? PackageStatus.SEASONAL_PROMO : PackageStatus.ACTIVE);

        if (req.campaignId() != null) {
            SeasonalCampaign campaign = campaignRepo.findById(req.campaignId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Campaign not found"));
            pkg.setCampaign(campaign);
        }
        pkg = packageRepo.save(pkg);

        for (LegInput li : req.legs()) {
            PackageLeg leg = new PackageLeg();
            leg.setTravelPackage(pkg);
            leg.setLegOrder(li.legOrder());
            leg.setInventoryId(li.inventoryId());
            leg.setInventoryType(li.inventoryType());
            leg.setLegTitle(li.legTitle());
            leg.setPlaceName(li.placeName());
            leg.setPlaceImageUrl(li.placeImageUrl());
            leg.setNotes(li.notes());
            legRepo.save(leg);
        }
        return toResponse(pkg, false);
    }

    @Transactional
    public void incrementBookedCount(UUID id, int travelers) {
        TravelPackage pkg = findPackage(id);
        if (pkg.getBookedCount() + travelers > pkg.getMaxCapacity()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Package capacity exceeded");
        }
        pkg.setBookedCount(pkg.getBookedCount() + travelers);
        if (pkg.getBookedCount() >= pkg.getMaxCapacity()) {
            pkg.setStatus(PackageStatus.SOLD_OUT);
        }
        packageRepo.save(pkg);
    }

    @Transactional
    public void decrementBookedCount(UUID id, int travelers) {
        TravelPackage pkg = findPackage(id);
        pkg.setBookedCount(Math.max(0, pkg.getBookedCount() - travelers));
        if (pkg.getStatus() == PackageStatus.SOLD_OUT && pkg.getBookedCount() < pkg.getMaxCapacity()) {
            pkg.setStatus(PackageStatus.ACTIVE);
        }
        packageRepo.save(pkg);
    }

    private TravelPackage findPackage(UUID id) {
        return packageRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Package not found"));
    }

    private String writeGallery(List<PlaceImageItem> gallery) {
        if (gallery == null || gallery.isEmpty()) return null;
        try {
            return objectMapper.writeValueAsString(gallery);
        } catch (Exception e) {
            return null;
        }
    }

    private List<PlaceImageItem> readGallery(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<List<PlaceImageItem>>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    private PackageResponse toResponse(TravelPackage pkg, boolean fetchLiveInventory) {
        List<PackageLegResponse> legs = legRepo.findByTravelPackageIdOrderByLegOrderAsc(pkg.getId()).stream()
                .map(leg -> {
                    Integer liveUnits = null;
                    if (fetchLiveInventory) {
                        try {
                            liveUnits = inventoryClient.getInventoryById(leg.getInventoryId()).availableUnits();
                        } catch (Exception ignored) {
                            liveUnits = null;
                        }
                    }
                    return new PackageLegResponse(
                            leg.getId(), leg.getLegOrder(), leg.getInventoryId(),
                            leg.getInventoryType(), leg.getLegTitle(),
                            leg.getPlaceName(), leg.getPlaceImageUrl(),
                            leg.getNotes(), liveUnits
                    );
                })
                .toList();

        String promoBadge = pkg.getCampaign() != null ? pkg.getCampaign().getPromoBadge() : null;
        return new PackageResponse(
                pkg.getId(), pkg.getSlug(), pkg.getTitle(), pkg.getDestination(),
                pkg.getSummary(), pkg.getCoverImageUrl(), readGallery(pkg.getGalleryImagesJson()),
                pkg.getDurationDays(), pkg.getBasePrice(),
                pkg.getDiscountPct(), pkg.getFinalPrice(), pkg.getMaxCapacity(),
                pkg.getBookedCount(), Math.max(0, pkg.getMaxCapacity() - pkg.getBookedCount()),
                promoBadge, pkg.getStatus(), legs
        );
    }
}