package com.voyagecraft.inventory.service;

import com.voyagecraft.inventory.dto.InventoryDtos.*;
import com.voyagecraft.inventory.entity.*;
import com.voyagecraft.inventory.repository.InventoryItemRepository;
import com.voyagecraft.inventory.repository.InventoryUnitRepository;
import com.voyagecraft.inventory.repository.SeatLockRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Service
public class InventoryService {

    private final InventoryItemRepository itemRepo;
    private final InventoryUnitRepository unitRepo;
    private final SeatLockRepository lockRepo;
    private final InventorySseService sseService;

    @Value("${voyagecraft.inventory.lock-ttl-seconds:600}")
    private long lockTtlSeconds;

    public InventoryService(InventoryItemRepository itemRepo,
                            InventoryUnitRepository unitRepo,
                            SeatLockRepository lockRepo,
                            InventorySseService sseService) {
        this.itemRepo = itemRepo;
        this.unitRepo = unitRepo;
        this.lockRepo = lockRepo;
        this.sseService = sseService;
    }

    public List<InventoryItemResponse> search(InventoryType type, String destination) {
        List<InventoryItem> items;
        if (type != null && destination != null && !destination.isBlank()) {
            items = itemRepo.findByInventoryTypeAndDestinationContainingIgnoreCaseAndStatusNot(type, destination, InventoryStatus.INACTIVE);
        } else if (type != null) {
            items = itemRepo.findByInventoryTypeAndStatusNot(type, InventoryStatus.INACTIVE);
        } else if (destination != null && !destination.isBlank()) {
            items = itemRepo.findByDestinationContainingIgnoreCaseAndStatusNot(destination, InventoryStatus.INACTIVE);
        } else {
            items = itemRepo.findAll();
        }
        return items.stream().map(this::toResponse).toList();
    }

    public InventoryItemResponse getById(UUID id) {
        return toResponse(findItem(id));
    }

    @Transactional
    public List<InventoryUnitResponse> getUnits(UUID inventoryId) {
        InventoryItem item = itemRepo.findByIdForUpdate(inventoryId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Inventory item not found"));
        List<InventoryUnit> units = unitRepo.findByInventoryItemIdOrderByUnitLabelAsc(inventoryId);
        if (units.isEmpty() && item.getTotalUnits() > 0) {
            if (item.getAvailableUnits() != item.getTotalUnits()) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT, "Inventory unit records are missing after units have been reserved"
                );
            }
            CreateInventoryRequest request = new CreateInventoryRequest(
                    item.getInventoryType(), item.getTitle(), item.getOperatorName(), item.getOrigin(),
                    item.getDestination(), item.getDepartureTime(), item.getArrivalTime(), item.getBasePrice(),
                    item.getTotalUnits(), item.getModeDetails(), null
            );
            units = generateDefaultUnits(request).stream()
                    .map(input -> createUnit(item, input))
                    .toList();
            unitRepo.saveAll(units);
        }
        return units.stream()
                .map(u -> new InventoryUnitResponse(
                        u.getId(), u.getUnitLabel(), u.getUnitTier(), u.getPriceMultiplier(),
                        u.getStatus() == UnitStatus.RESERVED ? "LOCKED" : u.getStatus().name(),
                        u.getDeck(), u.getRowNumber(), u.getColLetter(), u.getSeatType(),
                        u.getCoachClass(), u.getExtraFee(), u.getGenderRestriction(),
                        u.getOccupantGender(), u.getAdjacentUnitLabel()
                ))
                .toList();
    }

    @Transactional
    public InventoryItemResponse create(CreateInventoryRequest req) {
        InventoryItem item = new InventoryItem();
        item.setInventoryType(req.inventoryType());
        item.setTitle(req.title());
        item.setOperatorName(req.operatorName());
        item.setOrigin(req.origin());
        item.setDestination(req.destination());
        item.setDepartureTime(req.departureTime());
        item.setArrivalTime(req.arrivalTime());
        item.setBasePrice(req.basePrice());
        List<UnitInput> units = req.units();
        if (units == null || units.isEmpty()) {
            units = generateDefaultUnits(req);
        }
        if (units.size() != req.totalUnits()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "totalUnits must match the number of supplied units");
        }
        item.setTotalUnits(units.size());
        item.setAvailableUnits(units.size());
        if (req.modeDetails() != null) item.setModeDetails(req.modeDetails());
        item = itemRepo.save(item);

        for (UnitInput input : units) {
            unitRepo.save(createUnit(item, input));
        }
        return toResponse(item);
    }

    @Transactional
    public ReserveResponse reserve(ReserveRequest req) {
        InventoryItem item = findItem(req.inventoryId());
        if (item.getAvailableUnits() < req.unitsCount()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Insufficient capacity available");
        }

        List<InventoryUnit> targetUnits;
        if (req.unitIds() != null && !req.unitIds().isEmpty()) {
            targetUnits = unitRepo.findByIdInAndInventoryItemId(req.unitIds(), item.getId());
            if (targetUnits.size() != req.unitIds().size()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid unit selection");
            }
            Map<UUID, InventoryUnit> selectedById = new HashMap<>();
            targetUnits.forEach(unit -> selectedById.put(unit.getId(), unit));
            targetUnits = req.unitIds().stream().map(selectedById::get).toList();
        } else {
            targetUnits = unitRepo.findByInventoryItemIdAndStatus(item.getId(), UnitStatus.AVAILABLE)
                    .stream().limit(req.unitsCount()).toList();
            if (targetUnits.size() < req.unitsCount()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Not enough available units");
            }
        }
        if (targetUnits.size() != req.unitsCount()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "unitsCount must match the number of selected units");
        }
        List<String> passengerGenders = req.passengerGenders() != null ? req.passengerGenders() : List.of();
        if (!passengerGenders.isEmpty() && passengerGenders.size() != targetUnits.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Provide one passenger gender for each selected unit");
        }
        Map<String, InventoryUnit> unitsByLabel = new HashMap<>();
        unitRepo.findByInventoryItemIdOrderByUnitLabelAsc(item.getId())
                .forEach(unit -> unitsByLabel.put(unit.getUnitLabel(), unit));

        Map<String, OccupantGender> plannedGendersByLabel = new HashMap<>();
        for (int index = 0; index < targetUnits.size(); index++) {
            if (!passengerGenders.isEmpty()) {
                plannedGendersByLabel.put(targetUnits.get(index).getUnitLabel(), parseGender(passengerGenders.get(index)));
            }
        }

        BigDecimal totalAmount = BigDecimal.ZERO;
        for (int index = 0; index < targetUnits.size(); index++) {
            InventoryUnit unit = targetUnits.get(index);
            if (unit.getStatus() != UnitStatus.AVAILABLE) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Unit already reserved or booked: " + unit.getUnitLabel());
            }
            OccupantGender gender = passengerGenders.isEmpty() ? null : parseGender(passengerGenders.get(index));
            if (unit.getGenderRestriction() == GenderRestriction.FEMALE_ONLY && gender != OccupantGender.FEMALE) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unit is restricted to female passengers: " + unit.getUnitLabel());
            }
            boolean adjacentFemaleSelectedForFamily = req.familyBooking()
                    && hasPlannedAdjacentFemalePassenger(unit, plannedGendersByLabel);
            if (gender == OccupantGender.MALE
                    && hasAdjacentFemaleOccupant(unit, unitsByLabel, plannedGendersByLabel)
                    && !adjacentFemaleSelectedForFamily) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "A male passenger cannot be seated beside a female passenger unless both adjacent units are in the same family booking"
                );
            }
            unit.setStatus(UnitStatus.RESERVED);
            unit.setOccupantGender(gender);
            totalAmount = totalAmount
                    .add(item.getBasePrice().multiply(unit.getPriceMultiplier()))
                    .add(unit.getExtraFee());
        }
        unitRepo.saveAll(targetUnits);

        item.setAvailableUnits(item.getAvailableUnits() - targetUnits.size());
        if (item.getAvailableUnits() == 0) {
            item.setStatus(InventoryStatus.SOLD_OUT);
        }
        itemRepo.save(item);

        SeatLock lock = new SeatLock();
        lock.setBookingReference(req.bookingReference());
        lock.setInventoryItem(item);
        lock.setUnitIds(targetUnits.stream().map(InventoryUnit::getId).toArray(UUID[]::new));
        lock.setUnitsCount(targetUnits.size());
        lock.setStatus(LockStatus.HELD);
        lock.setExpiresAt(OffsetDateTime.now().plusSeconds(lockTtlSeconds));
        lock = lockRepo.save(lock);

        sseService.broadcastCapacity(new CapacityEvent(item.getId(), item.getInventoryType(), item.getAvailableUnits(), item.getStatus()));

        return new ReserveResponse(
                lock.getId(),
                item.getId(),
                targetUnits.stream().map(InventoryUnit::getId).toList(),
                totalAmount,
                lock.getExpiresAt()
        );
    }

    @Transactional
    public void confirmLock(UUID lockId) {
        SeatLock lock = lockRepo.findById(lockId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Seat lock not found"));
        if (lock.getStatus() != LockStatus.HELD) return;

        List<InventoryUnit> units = unitRepo.findAllById(List.of(lock.getUnitIds()));
        units.forEach(u -> u.setStatus(UnitStatus.BOOKED));
        unitRepo.saveAll(units);

        lock.setStatus(LockStatus.CONFIRMED);
        lockRepo.save(lock);
    }

    @Transactional
    public void releaseLock(UUID lockId) {
        SeatLock lock = lockRepo.findById(lockId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Seat lock not found"));
        releaseInternal(lock, LockStatus.RELEASED);
    }

    @Transactional
    public ReleaseUnitsResponse releaseUnits(UUID inventoryId, ReleaseUnitsRequest request) {
        InventoryItem item = findItem(inventoryId);
        List<SeatLock> locks = lockRepo.findByBookingReferenceAndInventoryItemId(
                request.bookingReference(), inventoryId
        ).stream()
                .filter(lock -> lock.getStatus() == LockStatus.HELD || lock.getStatus() == LockStatus.CONFIRMED)
                .toList();
        if (locks.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Active booking lock not found");
        }

        Set<UUID> requestedIds = request.unitIds() == null
                ? new HashSet<>()
                : new HashSet<>(request.unitIds());
        if (request.unitIds() != null && requestedIds.size() != request.unitIds().size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duplicate unit IDs are not allowed");
        }
        if (requestedIds.isEmpty()) {
            int released = 0;
            for (SeatLock lock : locks) {
                released += lock.getUnitsCount();
                releaseInternal(lock, LockStatus.RELEASED);
            }
            return new ReleaseUnitsResponse(item.getId(), released, findItem(item.getId()).getAvailableUnits());
        }

        Set<UUID> foundIds = new HashSet<>();
        int releasedCount = 0;
        List<InventoryUnit> releasedUnits = new ArrayList<>();
        for (SeatLock lock : locks) {
            List<UUID> lockUnitIds = List.of(lock.getUnitIds());
            List<UUID> releasing = lockUnitIds.stream().filter(requestedIds::contains).toList();
            if (releasing.isEmpty()) continue;
            foundIds.addAll(releasing);
            releasedUnits.addAll(unitRepo.findAllById(releasing));
            List<UUID> remaining = lockUnitIds.stream().filter(id -> !requestedIds.contains(id)).toList();
            releasedCount += releasing.size();
            lock.setUnitIds(remaining.toArray(UUID[]::new));
            lock.setUnitsCount(remaining.size());
            if (remaining.isEmpty()) {
                lock.setStatus(LockStatus.RELEASED);
            }
            lockRepo.save(lock);
        }
        if (!foundIds.equals(requestedIds)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "One or more units do not belong to this booking");
        }

        releasedUnits.forEach(unit -> {
            unit.setStatus(UnitStatus.AVAILABLE);
            unit.setOccupantGender(null);
        });
        unitRepo.saveAll(releasedUnits);
        item.setAvailableUnits(item.getAvailableUnits() + releasedCount);
        if (item.getStatus() == InventoryStatus.SOLD_OUT && item.getAvailableUnits() > 0) {
            item.setStatus(InventoryStatus.ACTIVE);
        }
        itemRepo.save(item);
        sseService.broadcastCapacity(new CapacityEvent(item.getId(), item.getInventoryType(), item.getAvailableUnits(), item.getStatus()));
        return new ReleaseUnitsResponse(item.getId(), releasedCount, item.getAvailableUnits());
    }

    @Scheduled(fixedDelay = 30000)
    @Transactional
    public void releaseExpiredLocks() {
        List<SeatLock> expired = lockRepo.findByStatusAndExpiresAtBefore(LockStatus.HELD, OffsetDateTime.now());
        for (SeatLock lock : expired) {
            releaseInternal(lock, LockStatus.EXPIRED);
        }
    }
    @Transactional
    public List<InventoryItemResponse> bulkImportCsv(org.springframework.web.multipart.MultipartFile file) {
        List<InventoryItemResponse> created = new java.util.ArrayList<>();
        try (var reader = new java.io.BufferedReader(
                new java.io.InputStreamReader(file.getInputStream(), java.nio.charset.StandardCharsets.UTF_8))) {
            String line;
            boolean header = true;
            while ((line = reader.readLine()) != null) {
                if (header) { header = false; continue; }
                if (line.isBlank()) continue;
                String[] cols = line.split(",");
                if (cols.length < 7) continue;

                InventoryType type = InventoryType.valueOf(cols[0].trim().toUpperCase());
                String title = cols[1].trim();
                String operator = cols[2].trim();
                String origin = cols[3].trim().isEmpty() ? null : cols[3].trim();
                String dest = cols[4].trim();
                BigDecimal price = new BigDecimal(cols[5].trim());
                int unitsCount = Integer.parseInt(cols[6].trim());

                List<UnitInput> units = new java.util.ArrayList<>();
                for (int i = 1; i <= unitsCount; i++) {
                    units.add(new UnitInput("Unit " + i, "STANDARD", BigDecimal.ONE));
                }
                created.add(create(new CreateInventoryRequest(
                        type, title, operator, origin, dest, null, null, price, unitsCount, java.util.Map.of(), units
                )));
            }
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid CSV format: " + ex.getMessage());
        }
        return created;
    }

    private void releaseInternal(SeatLock lock, LockStatus targetStatus) {
        if (lock.getStatus() != LockStatus.HELD && lock.getStatus() != LockStatus.CONFIRMED) return;

        List<InventoryUnit> units = unitRepo.findAllById(List.of(lock.getUnitIds()));
        units.forEach(u -> {
            u.setStatus(UnitStatus.AVAILABLE);
            u.setOccupantGender(null);
        });
        unitRepo.saveAll(units);

        InventoryItem item = lock.getInventoryItem();
        item.setAvailableUnits(item.getAvailableUnits() + lock.getUnitsCount());
        if (item.getStatus() == InventoryStatus.SOLD_OUT && item.getAvailableUnits() > 0) {
            item.setStatus(InventoryStatus.ACTIVE);
        }
        itemRepo.save(item);

        lock.setStatus(targetStatus);
        lockRepo.save(lock);

        sseService.broadcastCapacity(new CapacityEvent(item.getId(), item.getInventoryType(), item.getAvailableUnits(), item.getStatus()));
    }

    private InventoryItem findItem(UUID id) {
        return itemRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Inventory item not found"));
    }

    private InventoryUnit createUnit(InventoryItem item, UnitInput input) {
        InventoryUnit unit = new InventoryUnit();
        unit.setInventoryItem(item);
        unit.setUnitLabel(input.unitLabel());
        unit.setUnitTier(input.unitTier());
        unit.setPriceMultiplier(input.priceMultiplier() != null ? input.priceMultiplier() : BigDecimal.ONE);
        unit.setDeck(input.deck());
        unit.setRowNumber(input.rowNumber());
        unit.setColLetter(input.colLetter());
        unit.setSeatType(input.seatType());
        unit.setCoachClass(input.coachClass());
        unit.setExtraFee(input.extraFee());
        unit.setGenderRestriction(input.genderRestriction());
        unit.setAdjacentUnitLabel(input.adjacentUnitLabel());
        return unit;
    }

    private List<UnitInput> generateDefaultUnits(CreateInventoryRequest req) {
        List<UnitInput> units = new ArrayList<>(req.totalUnits());
        Map<String, Object> details = req.modeDetails() != null ? req.modeDetails() : Map.of();
        String coachClass = detail(details, "coachClass", "");
        switch (req.inventoryType()) {
            case AIRWAY -> {
                String[] columns = {"A", "B", "C", "D", "E", "F"};
                for (int index = 0; index < req.totalUnits(); index++) {
                    int row = index / columns.length + 1;
                    String column = columns[index % columns.length];
                    String seatType = switch (column) {
                        case "A", "F" -> "WINDOW";
                        case "B", "E" -> "MIDDLE";
                        default -> "AISLE";
                    };
                    units.add(new UnitInput(row + column, "STANDARD", BigDecimal.ONE,
                            "MAIN", row, column, seatType,
                            nonBlank(coachClass, "ECONOMY"), BigDecimal.ZERO, GenderRestriction.NONE, null));
                }
            }
            case ROADWAY -> {
                boolean seater = "SEATER_AC".equalsIgnoreCase(coachClass);
                String resolvedClass = nonBlank(coachClass, "SLEEPER_AC");
                String[][] positions = {{"L1", "L2"}, {"U1", "U2"}};
                for (int index = 0; index < req.totalUnits(); index++) {
                    int row = index / 4 + 1;
                    String[] pair = positions[(index % 4) / 2];
                    String label = pair[index % 2];
                    String deck = label.startsWith("L") ? "LOWER_DECK" : "UPPER_DECK";
                    String seatType = seater ? "SEATER" : (label.startsWith("L") ? "LOWER_BERTH" : "UPPER_BERTH");
                    units.add(new UnitInput("R" + row + "-" + label, "STANDARD", BigDecimal.ONE,
                            deck, row, label, seatType, resolvedClass, BigDecimal.ZERO,
                            GenderRestriction.NONE, "R" + row + "-" + pair[0] + "<->R" + row + "-" + pair[1]));
                }
            }
            case RAILWAY -> {
                String coach = detail(details, "coach", "S1");
                String resolvedClass = nonBlank(coachClass, "SL");
                String[] seatTypes = {"LOWER_BERTH", "MIDDLE_BERTH", "UPPER_BERTH", "SIDE_LOWER", "SIDE_UPPER"};
                for (int index = 0; index < req.totalUnits(); index++) {
                    int row = index / seatTypes.length + 1;
                    String label = coach + "-" + row + seatTypes[index % seatTypes.length];
                    units.add(new UnitInput(label, resolvedClass, BigDecimal.ONE, null, row,
                            String.valueOf(index % seatTypes.length + 1), seatTypes[index % seatTypes.length],
                            resolvedClass, BigDecimal.ZERO, GenderRestriction.NONE, null));
                }
            }
            case WATERWAY -> {
                boolean ferry = "FERRY".equalsIgnoreCase(detail(details, "vesselType", ""));
                String[] cabinTypes = {"INTERIOR_CABIN", "OCEANVIEW_CABIN", "BALCONY_CABIN", "SUITE"};
                String[] seatTypes = {"WINDOW", "MIDDLE", "AISLE"};
                for (int index = 0; index < req.totalUnits(); index++) {
                    int row = index / 6 + 1;
                    String column = String.valueOf(index % 6 + 1);
                    String type = ferry ? seatTypes[index % seatTypes.length] : cabinTypes[index % cabinTypes.length];
                    String deck = ferry ? "PROMENADE" : (index % 2 == 0 ? "OCEANVIEW" : "UPPER_DECK");
                    units.add(new UnitInput((ferry ? "SEAT-" : "CABIN-") + (100 + index + 1),
                            "STANDARD", BigDecimal.ONE, deck, row, column, type,
                            ferry ? nonBlank(coachClass, "SEATER") : "CABIN",
                            BigDecimal.ZERO, GenderRestriction.NONE, null));
                }
            }
            case ACCOMMODATION -> {
                String[] roomTypes = {"KING_ROOM", "TWIN_ROOM"};
                for (int index = 0; index < req.totalUnits(); index++) {
                    units.add(new UnitInput(String.format(Locale.ROOT, "ROOM-%03d", index + 1),
                            "STANDARD", BigDecimal.ONE, null, null, null,
                            roomTypes[index % roomTypes.length], "ROOM",
                            BigDecimal.ZERO, GenderRestriction.NONE, null));
                }
            }
        }
        return units;
    }

    private String detail(Map<String, Object> details, String key, String fallback) {
        Object value = details.get(key);
        return value != null ? value.toString() : fallback;
    }

    private String nonBlank(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }

    private OccupantGender parseGender(String gender) {
        if (gender == null || gender.isBlank()) return null;
        try {
            return OccupantGender.valueOf(gender.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported passenger gender: " + gender);
        }
    }

    private boolean hasAdjacentFemaleOccupant(InventoryUnit unit, Map<String, InventoryUnit> unitsByLabel,
                                              Map<String, OccupantGender> plannedGendersByLabel) {
        String adjacent = unit.getAdjacentUnitLabel();
        if (adjacent == null || adjacent.isBlank()) return false;
        String[] labels = adjacent.split("<->");
        for (String label : labels) {
            String candidate = label.trim();
            if (candidate.equals(unit.getUnitLabel())) continue;
            if (plannedGendersByLabel.get(candidate) == OccupantGender.FEMALE) return true;
            InventoryUnit neighbor = unitsByLabel.get(candidate);
            if (neighbor != null
                    && (neighbor.getStatus() == UnitStatus.RESERVED || neighbor.getStatus() == UnitStatus.BOOKED)
                    && neighbor.getOccupantGender() == OccupantGender.FEMALE) {
                return true;
            }
        }
        return false;
    }

    private boolean hasPlannedAdjacentFemalePassenger(InventoryUnit unit,
                                                       Map<String, OccupantGender> plannedGendersByLabel) {
        String adjacent = unit.getAdjacentUnitLabel();
        if (adjacent == null || adjacent.isBlank()) return false;
        for (String label : adjacent.split("<->")) {
            String candidate = label.trim();
            if (!candidate.equals(unit.getUnitLabel())
                    && plannedGendersByLabel.get(candidate) == OccupantGender.FEMALE) return true;
        }
        return false;
    }

    private InventoryItemResponse toResponse(InventoryItem i) {
        double occupancy = i.getTotalUnits() > 0
                ? (double) (i.getTotalUnits() - i.getAvailableUnits()) / i.getTotalUnits()
                : 0.0;
        boolean surgeActive = occupancy > 0.80;
        BigDecimal effectivePrice = surgeActive
                ? i.getBasePrice().multiply(new BigDecimal("1.10")).setScale(2, java.math.RoundingMode.HALF_UP)
                : i.getBasePrice();

        return new InventoryItemResponse(
                i.getId(), i.getInventoryType(), i.getTitle(), i.getOperatorName(),
                i.getOrigin(), i.getDestination(), i.getDepartureTime(), i.getArrivalTime(),
                i.getBasePrice(), effectivePrice, surgeActive,
                i.getTotalUnits(), i.getAvailableUnits(), i.getStatus(), i.getModeDetails()
        );
    }
    }
