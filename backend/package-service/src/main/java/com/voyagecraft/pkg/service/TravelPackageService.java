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
        BigDecimal finalPrice = computeFinalPrice(req.basePrice(), discount);

        TravelPackage pkg = new TravelPackage();
        pkg.setSlug(req.slug().trim());
        pkg.setTitle(req.title().trim());
        pkg.setDestination(req.destination().trim());
        pkg.setSummary(req.summary().trim());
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

        saveLegs(pkg, req.legs());
        return toResponse(pkg, false);
    }

    @Transactional
    public PackageResponse updatePackage(UUID id, CreatePackageRequest req) {
        TravelPackage pkg = findPackage(id);
        String newSlug = req.slug() != null ? req.slug().trim() : pkg.getSlug();
        if (!newSlug.equalsIgnoreCase(pkg.getSlug()) && packageRepo.existsBySlug(newSlug)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Package slug already exists");
        }

        BigDecimal discount = req.discountPct() != null ? req.discountPct() : BigDecimal.ZERO;
        BigDecimal finalPrice = computeFinalPrice(req.basePrice(), discount);

        pkg.setSlug(newSlug);
        pkg.setTitle(req.title().trim());
        pkg.setDestination(req.destination().trim());
        pkg.setSummary(req.summary().trim());
        pkg.setCoverImageUrl(req.coverImageUrl());
        pkg.setGalleryImagesJson(writeGallery(req.placeGallery()));
        pkg.setDurationDays(req.durationDays());
        pkg.setBasePrice(req.basePrice());
        pkg.setDiscountPct(discount);
        pkg.setFinalPrice(finalPrice);
        pkg.setMaxCapacity(Math.max(req.maxCapacity(), pkg.getBookedCount()));

        if (pkg.getBookedCount() >= pkg.getMaxCapacity()) {
            pkg.setStatus(PackageStatus.SOLD_OUT);
        } else {
            pkg.setStatus(discount.compareTo(BigDecimal.ZERO) > 0 ? PackageStatus.SEASONAL_PROMO : PackageStatus.ACTIVE);
        }

        if (req.campaignId() != null) {
            SeasonalCampaign campaign = campaignRepo.findById(req.campaignId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Campaign not found"));
            pkg.setCampaign(campaign);
        }
        pkg = packageRepo.save(pkg);

        if (req.legs() != null && !req.legs().isEmpty()) {
            List<PackageLeg> oldLegs = legRepo.findByTravelPackageIdOrderByLegOrderAsc(pkg.getId());
            legRepo.deleteAll(oldLegs);
            legRepo.flush();
            saveLegs(pkg, req.legs());
        }
        return toResponse(pkg, false);
    }

    @Transactional
    public void deletePackage(UUID id) {
        TravelPackage pkg = findPackage(id);
        List<PackageLeg> legs = legRepo.findByTravelPackageIdOrderByLegOrderAsc(pkg.getId());
        legRepo.deleteAll(legs);
        packageRepo.delete(pkg);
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

    private BigDecimal computeFinalPrice(BigDecimal basePrice, BigDecimal discountPct) {
        BigDecimal multiplier = BigDecimal.ONE.subtract(
                discountPct.divide(BigDecimal.valueOf(100), 4, RoundingMode.HALF_UP)
        );
        return basePrice.multiply(multiplier).setScale(2, RoundingMode.HALF_UP);
    }

    private void saveLegs(TravelPackage pkg, List<LegInput> legInputs) {
        for (LegInput li : legInputs) {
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