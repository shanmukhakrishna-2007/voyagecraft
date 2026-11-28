package com.voyagecraft.inventory.service;

import com.voyagecraft.inventory.entity.GenderRestriction;
import com.voyagecraft.inventory.entity.InventoryItem;
import com.voyagecraft.inventory.entity.InventoryType;
import com.voyagecraft.inventory.entity.InventoryUnit;
import com.voyagecraft.inventory.entity.OccupantGender;
import com.voyagecraft.inventory.entity.UnitStatus;
import com.voyagecraft.inventory.repository.InventoryItemRepository;
import com.voyagecraft.inventory.repository.InventoryUnitRepository;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.*;

@Service
public class BatchSeatAllocationService {

    public static final int HOLD_TTL_MINUTES = 7;

    private final InventoryItemRepository itemRepo;
    private final InventoryUnitRepository unitRepo;
    private final InventorySseService sseService;

    public BatchSeatAllocationService(
            InventoryItemRepository itemRepo,
            InventoryUnitRepository unitRepo,
            InventorySseService sseService) {
        this.itemRepo = itemRepo;
        this.unitRepo = unitRepo;
        this.sseService = sseService;
    }

    public record PassengerSpec(String name, Integer age, String gender, String concessionQuota, String berthPreference) {}

    public record BatchLockRequest(
            UUID inventoryId,
            String lockReference,
            List<UUID> unitIds,
            List<PassengerSpec> passengers,
            boolean familyBooking) {}

    public record RailAllocateRequest(
            UUID inventoryId,
            String lockReference,
            String coachClass,
            List<PassengerSpec> passengers) {}

    public record LockedUnitSummary(
            UUID unitId,
            String unitLabel,
            String coachCode,
            Integer bayNumber,
            String seatType,
            String deck,
            OffsetDateTime lockedUntil) {}

    @Transactional
    public List<LockedUnitSummary> atomicBatchLock(BatchLockRequest req) {
        UUID inventoryId = req.inventoryId();
        if (inventoryId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "inventoryId is required.");
        }
        if (req.unitIds() == null || req.unitIds().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At least one seat/unit must be selected.");
        }
        if (req.passengers() == null || req.passengers().size() != req.unitIds().size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Selected seats (" + req.unitIds().size() + ") must match passenger count.");
        }

        InventoryItem item = itemRepo.findById(inventoryId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Inventory item not found."));

        List<InventoryUnit> lockedRows = unitRepo.findAllForBatchLock(inventoryId, req.unitIds());
        if (lockedRows.size() != req.unitIds().size()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "One or more selected seats do not exist.");
        }

        Map<UUID, InventoryUnit> byId = new HashMap<>();
        for (InventoryUnit u : lockedRows) {
            byId.put(u.getId(), u);
        }
        List<InventoryUnit> orderedUnits = new ArrayList<>();
        for (UUID uid : req.unitIds()) {
            orderedUnits.add(byId.get(uid));
        }

        OffsetDateTime now = OffsetDateTime.now();
        List<String> unavailable = new ArrayList<>();
        for (InventoryUnit unit : orderedUnits) {
            if (unit.getStatus() == UnitStatus.RESERVED && unit.getLockedUntil() != null && unit.getLockedUntil().isBefore(now)) {
                unit.setStatus(UnitStatus.AVAILABLE);
                unit.setLockedUntil(null);
                unit.setLockReference(null);
                unit.setOccupantGender(null);
            }
            if (unit.getStatus() != UnitStatus.AVAILABLE) {
                unavailable.add(unit.getUnitLabel());
            }
        }
        if (!unavailable.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Seats already taken or locked: " + String.join(", ", unavailable) + ". Please re-select.");
        }

        List<InventoryUnit> allItemUnits = unitRepo.findAll().stream()
            .filter(u -> u.getInventoryItem() != null && inventoryId.equals(u.getInventoryItem().getId()))
            .toList();
        Map<String, InventoryUnit> byLabel = new HashMap<>();
        for (InventoryUnit u : allItemUnits) {
            if (u.getUnitLabel() != null) {
                byLabel.putIfAbsent(u.getUnitLabel(), u);
            }
        }
        Set<UUID> batchIds = new HashSet<>(req.unitIds());

        for (int i = 0; i < orderedUnits.size(); i++) {
            InventoryUnit unit = orderedUnits.get(i);
            PassengerSpec pax = req.passengers().get(i);
            String gender = pax.gender() == null ? "OTHER" : pax.gender().toUpperCase(Locale.ROOT);
            int age = pax.age() == null ? 25 : pax.age();

            if (item.getInventoryType() == InventoryType.AIRWAY && unit.isExitRow()) {
                if (age < 15 || age >= 65 || "PREGNANT".equalsIgnoreCase(pax.concessionQuota())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "Exit-row seat " + unit.getUnitLabel() + " is not eligible for children (<15), seniors (65+), or pregnant passengers.");
                }
            }

            if (item.getInventoryType() == InventoryType.ROADWAY && "MALE".equals(gender)) {
                if (unit.getGenderRestriction() == GenderRestriction.FEMALE_ONLY && !req.familyBooking()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "Seat " + unit.getUnitLabel() + " is reserved for female passengers.");
                }
                if (unit.getAdjacentUnitLabel() != null) {
                    InventoryUnit adj = byLabel.get(unit.getAdjacentUnitLabel());
                    boolean adjBookedByFemale = adj != null
                            && adj.getStatus() != UnitStatus.AVAILABLE
                            && adj.getOccupantGender() == OccupantGender.FEMALE;
                    boolean adjInSameFamilyBatch = adj != null && batchIds.contains(adj.getId()) && req.familyBooking();
                    if (adjBookedByFemale && !adjInSameFamilyBatch && !req.familyBooking()) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                                "Seat " + unit.getUnitLabel() + " is adjacent to a solo female passenger (female or family booking only).");
                    }
                }
            }
        }

        OffsetDateTime expiresAt = now.plusMinutes(HOLD_TTL_MINUTES);
        String lockRef = (req.lockReference() == null || req.lockReference().isBlank())
                ? "LOCK-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase()
                : req.lockReference();

        for (int i = 0; i < orderedUnits.size(); i++) {
            InventoryUnit unit = orderedUnits.get(i);
            PassengerSpec pax = req.passengers().get(i);
            unit.setStatus(UnitStatus.RESERVED);
            unit.setLockedUntil(expiresAt);
            unit.setLockReference(lockRef);
            unit.setOccupantGender(parseGender(pax.gender()));
        }
        unitRepo.saveAll(orderedUnits);
        broadcastSeatChange(item);

        List<LockedUnitSummary> summaries = new ArrayList<>();
        for (InventoryUnit u : orderedUnits) {
            summaries.add(new LockedUnitSummary(
                    u.getId(), u.getUnitLabel(), u.getCoachCode(), u.getBayNumber(),
                    u.getSeatType(), u.getDeck(), expiresAt));
        }
        return summaries;
    }

    @Transactional
    public List<LockedUnitSummary> allocateRailBestFit(RailAllocateRequest req) {
        UUID inventoryId = req.inventoryId();
        if (inventoryId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "inventoryId is required.");
        }
        if (req.coachClass() == null || req.coachClass().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "coachClass is required.");
        }
        if (req.passengers() == null || req.passengers().isEmpty() || req.passengers().size() > 6) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Rail bookings support 1 to 6 passengers per PNR.");
        }

        InventoryItem item = itemRepo.findById(inventoryId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Train inventory not found."));

        List<InventoryUnit> coachUnits = unitRepo.findAllByCoachClassForUpdate(inventoryId, req.coachClass());
        OffsetDateTime now = OffsetDateTime.now();

        List<InventoryUnit> available = new ArrayList<>();
        for (InventoryUnit u : coachUnits) {
            if (u.getStatus() == UnitStatus.RESERVED && u.getLockedUntil() != null && u.getLockedUntil().isBefore(now)) {
                u.setStatus(UnitStatus.AVAILABLE);
                u.setLockedUntil(null);
                u.setLockReference(null);
                u.setOccupantGender(null);
            }
            if (u.getStatus() == UnitStatus.AVAILABLE) {
                available.add(u);
            }
        }

        int needed = req.passengers().size();
        if (available.size() < needed) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Only " + available.size() + " seats available in class " + req.coachClass() + ".");
        }

        Map<String, List<InventoryUnit>> byCoach = new HashMap<>();
        for (InventoryUnit u : available) {
            String coach = u.getCoachCode() == null ? "C1" : u.getCoachCode();
            byCoach.computeIfAbsent(coach, k -> new ArrayList<>()).add(u);
        }

        List<List<InventoryUnit>> coachesByCapacity = new ArrayList<>(byCoach.values());
        coachesByCapacity.sort((a, b) -> Integer.compare(b.size(), a.size()));

        List<InventoryUnit> candidatePool = null;
        for (List<InventoryUnit> coachList : coachesByCapacity) {
            Map<Integer, List<InventoryUnit>> byBay = new HashMap<>();
            for (InventoryUnit u : coachList) {
                int bay = u.getBayNumber() == null ? 1 : u.getBayNumber();
                byBay.computeIfAbsent(bay, k -> new ArrayList<>()).add(u);
            }
            List<InventoryUnit> bestBay = null;
            for (List<InventoryUnit> bayUnits : byBay.values()) {
                if (bayUnits.size() >= needed && (bestBay == null || bayUnits.size() < bestBay.size())) {
                    bestBay = bayUnits;
                }
            }
            if (bestBay != null) {
                candidatePool = new ArrayList<>(bestBay);
                break;
            }
        }
        if (candidatePool == null) {
            for (List<InventoryUnit> coachList : coachesByCapacity) {
                if (coachList.size() >= needed) {
                    candidatePool = new ArrayList<>(coachList);
                    break;
                }
            }
        }
        if (candidatePool == null) {
            candidatePool = new ArrayList<>(available);
        }

        boolean isChairCoach = Set.of("CC", "EC", "EV", "2S").contains(req.coachClass().toUpperCase(Locale.ROOT));

        List<Integer> paxOrder = new ArrayList<>();
        for (int i = 0; i < needed; i++) paxOrder.add(i);
        paxOrder.sort((a, b) -> Boolean.compare(
                isPriorityLowerBerth(req.passengers().get(b)),
                isPriorityLowerBerth(req.passengers().get(a))
        ));

        InventoryUnit[] assigned = new InventoryUnit[needed];
        for (int idx : paxOrder) {
            PassengerSpec pax = req.passengers().get(idx);
            String desiredType = resolveDesiredRailType(pax, isChairCoach);

            InventoryUnit chosen = null;
            for (InventoryUnit candidate : candidatePool) {
                if (desiredType != null && desiredType.equalsIgnoreCase(candidate.getSeatType())) {
                    chosen = candidate;
                    break;
                }
            }
            if (chosen == null) {
                chosen = candidatePool.get(0);
            }

            candidatePool.remove(chosen);
            assigned[idx] = chosen;
        }

        OffsetDateTime expiresAt = now.plusMinutes(HOLD_TTL_MINUTES);
        String lockRef = (req.lockReference() == null || req.lockReference().isBlank())
                ? "RAIL-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase()
                : req.lockReference();

        List<InventoryUnit> allocated = Arrays.asList(assigned);
        for (int i = 0; i < allocated.size(); i++) {
            InventoryUnit u = allocated.get(i);
            u.setStatus(UnitStatus.RESERVED);
            u.setLockedUntil(expiresAt);
            u.setLockReference(lockRef);
            u.setOccupantGender(parseGender(req.passengers().get(i).gender()));
        }
        unitRepo.saveAll(allocated);
        broadcastSeatChange(item);

        List<LockedUnitSummary> summaries = new ArrayList<>();
        for (InventoryUnit u : allocated) {
            summaries.add(new LockedUnitSummary(
                    u.getId(), u.getUnitLabel(), u.getCoachCode(), u.getBayNumber(),
                    u.getSeatType(), u.getDeck(), expiresAt));
        }
        return summaries;
    }

    @Scheduled(fixedDelay = 30000)
    @Transactional
    public void releaseExpiredHolds() {
        List<InventoryUnit> expired = unitRepo.findExpiredLocks(OffsetDateTime.now());
        if (expired.isEmpty()) return;

        Set<InventoryItem> affectedItems = new HashSet<>();
        for (InventoryUnit unit : expired) {
            unit.setStatus(UnitStatus.AVAILABLE);
            unit.setLockedUntil(null);
            unit.setLockReference(null);
            unit.setOccupantGender(null);
            if (unit.getInventoryItem() != null) affectedItems.add(unit.getInventoryItem());
        }
        unitRepo.saveAll(expired);
        affectedItems.forEach(this::broadcastSeatChange);
    }

    private boolean isPriorityLowerBerth(PassengerSpec pax) {
        if ("PREGNANT".equalsIgnoreCase(pax.concessionQuota()) || "SENIOR_CITIZEN".equalsIgnoreCase(pax.concessionQuota())) {
            return true;
        }
        int age = pax.age() == null ? 25 : pax.age();
        String gender = pax.gender() == null ? "" : pax.gender().toUpperCase(Locale.ROOT);
        return ("MALE".equals(gender) && age >= 60) || ("FEMALE".equals(gender) && age >= 45);
    }

    private String resolveDesiredRailType(PassengerSpec pax, boolean isChairCoach) {
        if (isChairCoach) {
            if (isPriorityLowerBerth(pax)) return "WINDOW";
            return pax.berthPreference();
        }
        if (isPriorityLowerBerth(pax)) return "LOWER_BERTH";
        return pax.berthPreference();
    }

    private OccupantGender parseGender(String gender) {
        if (gender == null) return OccupantGender.OTHER;
        return switch (gender.toUpperCase(Locale.ROOT)) {
            case "MALE" -> OccupantGender.MALE;
            case "FEMALE" -> OccupantGender.FEMALE;
            default -> OccupantGender.OTHER;
        };
    }

    private void broadcastSeatChange(InventoryItem item) {
        try {
                long availableCount = unitRepo.findAll().stream()
                    .filter(u -> u.getInventoryItem() != null && item.getId().equals(u.getInventoryItem().getId()))
                    .filter(u -> u.getStatus() == UnitStatus.AVAILABLE)
                    .count();
            item.setAvailableUnits((int) availableCount);
            itemRepo.save(item);
            sseService.broadcastUnitUpdate(item.getId(), (int) availableCount);
        } catch (Exception ignored) {
            // Do not fail lock transaction if no SSE listeners are attached
        }
    }
}