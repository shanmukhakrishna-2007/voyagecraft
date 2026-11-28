package com.voyagecraft.inventory.service;

import com.voyagecraft.inventory.dto.InventoryDtos.*;
import com.voyagecraft.inventory.entity.*;
import com.voyagecraft.inventory.repository.InventoryItemRepository;
import com.voyagecraft.inventory.repository.InventoryUnitRepository;
import com.voyagecraft.inventory.repository.SeatLockRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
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
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class InventoryService {

    private final InventoryItemRepository itemRepo;
    private final InventoryUnitRepository unitRepo;
    private final SeatLockRepository lockRepo;
    private final InventorySseService sseService;

    @PersistenceContext
    private EntityManager entityManager;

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
                        u.getOccupantGender(), u.getAdjacentUnitLabel(),
                        u.getCoachCode(), u.isExitRow()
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
        if (req.metadataJson() != null && !req.metadataJson().isBlank()) {
            item.setMetadataJson(req.metadataJson());
        }

        Map<String, Object> details = req.modeDetails() != null ? new HashMap<>(req.modeDetails()) : new HashMap<>();
        if (req.layoutTemplate() != null && !req.layoutTemplate().isBlank()) {
            details.put("layoutTemplate", req.layoutTemplate().trim());
        }
        item.setModeDetails(details);

        List<UnitInput> units = req.units();
        if (units == null || units.isEmpty()) {
            units = generateDefaultUnits(req);
        }
        int resolvedTotalUnits = (units != null && !units.isEmpty()) ? units.size() : Math.max(1, req.totalUnits());
        item.setTotalUnits(resolvedTotalUnits);
        item.setAvailableUnits(resolvedTotalUnits);
        item = itemRepo.save(item);

        if (units != null) {
            for (UnitInput input : units) {
                unitRepo.save(createUnit(item, input));
            }
        }
        return toResponse(item);
    }

    @Transactional
    public List<InventoryItemResponse> bulkCreate(List<CreateInventoryRequest> requests) {
        List<InventoryItemResponse> created = new ArrayList<>();
        for (CreateInventoryRequest req : requests) {
            created.add(create(req));
        }
        return created;
    }

    @Transactional
    public InventoryItemResponse updateOperationalStatus(UUID id, String operationalStatus, Integer delayMinutes, String advisoryNote) {
        InventoryItem item = findItem(id);
        if (operationalStatus != null && !operationalStatus.isBlank()) {
            item.setOperationalStatus(operationalStatus.trim());
        }
        item.setDelayMinutes(delayMinutes);
        item.setAdvisoryNote(advisoryNote);
        item = itemRepo.save(item);

        sseService.broadcastOperationalStatus(item.getId(), item.getOperationalStatus(), item.getDelayMinutes(), item.getAdvisoryNote());
        return toResponse(item);
    }

    @Transactional
    public InventoryItemResponse update(UUID id, CreateInventoryRequest req) {
        InventoryItem item = findItem(id);
        if (req.inventoryType() != null) item.setInventoryType(req.inventoryType());
        if (req.title() != null && !req.title().isBlank()) item.setTitle(req.title().trim());
        if (req.operatorName() != null && !req.operatorName().isBlank()) item.setOperatorName(req.operatorName().trim());
        if (req.origin() != null) item.setOrigin(req.origin().trim());
        if (req.destination() != null) item.setDestination(req.destination().trim());
        if (req.departureTime() != null) item.setDepartureTime(req.departureTime());
        if (req.arrivalTime() != null) item.setArrivalTime(req.arrivalTime());
        if (req.basePrice() != null) item.setBasePrice(req.basePrice());
        if (req.modeDetails() != null && !req.modeDetails().isEmpty()) item.setModeDetails(req.modeDetails());

        if (req.totalUnits() > 0 && req.totalUnits() != item.getTotalUnits()) {
            int bookedOrReserved = Math.max(0, item.getTotalUnits() - item.getAvailableUnits());
            int newTotal = Math.max(req.totalUnits(), bookedOrReserved);
            item.setTotalUnits(newTotal);
            item.setAvailableUnits(Math.max(0, newTotal - bookedOrReserved));
            item.setStatus(item.getAvailableUnits() == 0 ? InventoryStatus.SOLD_OUT : InventoryStatus.ACTIVE);
        }

        item = itemRepo.save(item);
        sseService.broadcastCapacity(new CapacityEvent(item.getId(), item.getInventoryType(), item.getAvailableUnits(), item.getStatus()));
        return toResponse(item);
    }

    @Transactional
    public void delete(UUID id) {
        InventoryItem item = findItem(id);
        entityManager.createNativeQuery("DELETE FROM seat_locks WHERE inventory_id = :id").setParameter("id", id).executeUpdate();
        entityManager.createNativeQuery("DELETE FROM reviews WHERE inventory_id = :id").setParameter("id", id).executeUpdate();
        entityManager.createNativeQuery("DELETE FROM inventory_units WHERE inventory_id = :id").setParameter("id", id).executeUpdate();
        itemRepo.delete(item);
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
        unit.setCoachCode(input.coachCode());
        if (input.exitRow() != null) {
            unit.setExitRow(input.exitRow());
        }
        unit.setExtraFee(input.extraFee());
        unit.setGenderRestriction(input.genderRestriction());
        unit.setAdjacentUnitLabel(input.adjacentUnitLabel());
        return unit;
    }

    private List<UnitInput> generateDefaultUnits(CreateInventoryRequest req) {
        int totalUnits = Math.max(1, req.totalUnits());
        List<UnitInput> units = new ArrayList<>(totalUnits);
        Map<String, Object> details = req.modeDetails() != null ? req.modeDetails() : Map.of();
        String coachClass = detail(details, "coachClass", "");
        String template = req.layoutTemplate() != null && !req.layoutTemplate().isBlank()
                ? req.layoutTemplate().trim().toUpperCase(Locale.ROOT)
                : detail(details, "layoutTemplate", "").toUpperCase(Locale.ROOT);

        switch (req.inventoryType()) {
            case AIRWAY -> {
                if (template.contains("FIRST_1_1")) {
                    String[] cols = {"A", "F"};
                    for (int i = 0; i < totalUnits; i++) {
                        int row = (i / 2) + 1;
                        String col = cols[i % 2];
                        units.add(new UnitInput(row + col, "FIRST", new BigDecimal("3.00"),
                                "MAIN", row, col, "WINDOW", "FIRST", new BigDecimal("1500.00"),
                                GenderRestriction.NONE, null, null, false));
                    }
                } else if (template.contains("BUSINESS_2_2")) {
                    String[] cols = {"A", "C", "D", "F"};
                    for (int i = 0; i < totalUnits; i++) {
                        int row = (i / 4) + 1;
                        String col = cols[i % 4];
                        String seatType = (col.equals("A") || col.equals("F")) ? "WINDOW" : "AISLE";
                        units.add(new UnitInput(row + col, "BUSINESS", new BigDecimal("1.80"),
                                "MAIN", row, col, seatType, "BUSINESS", new BigDecimal("800.00"),
                                GenderRestriction.NONE, null, null, false));
                    }
                } else {
                    // Standard Economy 3-3 (A, B, C | D, E, F) with exit rows and premium front row
                    String[] columns = {"A", "B", "C", "D", "E", "F"};
                    int totalRows = (totalUnits + 5) / 6;
                    int middleExitRow = Math.max(2, totalRows / 2);

                    for (int index = 0; index < totalUnits; index++) {
                        int row = index / columns.length + 1;
                        String column = columns[index % columns.length];
                        String seatType = switch (column) {
                            case "A", "F" -> "WINDOW";
                            case "B", "E" -> "MIDDLE";
                            default -> "AISLE";
                        };
                        boolean isExit = (row == middleExitRow || (totalRows >= 10 && row == middleExitRow + 1));
                        boolean isFrontRow = (row == 1);

                        String tier = isFrontRow ? "PREMIUM_ECONOMY" : (isExit ? "EXTRA_LEGROOM" : "ECONOMY");
                        BigDecimal multiplier = isFrontRow ? new BigDecimal("1.20") : BigDecimal.ONE;
                        BigDecimal fee = isExit ? new BigDecimal("499.00") : (isFrontRow ? new BigDecimal("299.00") : BigDecimal.ZERO);

                        units.add(new UnitInput(row + column, tier, multiplier,
                                "MAIN", row, column, seatType,
                                nonBlank(coachClass, "ECONOMY"), fee, GenderRestriction.NONE, null, null, isExit));
                    }
                }
            }
            case ROADWAY -> {
                boolean seater = "SEATER_2_2".equalsIgnoreCase(template) || "SEATER_AC".equalsIgnoreCase(coachClass);
                boolean hybrid = "HYBRID".equalsIgnoreCase(template);

                if (seater) {
                    // AC Seater 2+2
                    String[] cols = {"A", "B", "C", "D"};
                    for (int index = 0; index < totalUnits; index++) {
                        int row = (index / 4) + 1;
                        String col = cols[index % 4];
                        String seatType = (col.equals("A") || col.equals("D")) ? "WINDOW" : "AISLE";
                        String pair = (col.equals("A") || col.equals("B"))
                                ? "R" + row + "-A<->R" + row + "-B"
                                : "R" + row + "-C<->R" + row + "-D";
                        units.add(new UnitInput("R" + row + "-" + col, "STANDARD", BigDecimal.ONE,
                                "MAIN", row, col, seatType, "SEATER_AC", BigDecimal.ZERO,
                                GenderRestriction.NONE, pair, null, false));
                    }
                } else if (hybrid) {
                    // Lower deck 2+2 seater chairs + Upper deck 2+1 sleeper berths
                    int lowerCount = totalUnits / 2;
                    String[] sCols = {"A", "B", "C", "D"};
                    for (int index = 0; index < lowerCount; index++) {
                        int row = (index / 4) + 1;
                        String col = sCols[index % 4];
                        String seatType = (col.equals("A") || col.equals("D")) ? "WINDOW" : "AISLE";
                        String pair = (col.equals("A") || col.equals("B"))
                                ? "R" + row + "-A<->R" + row + "-B"
                                : "R" + row + "-C<->R" + row + "-D";
                        units.add(new UnitInput("R" + row + "-" + col, "SEATER", BigDecimal.ONE,
                                "LOWER_DECK", row, col, seatType, "HYBRID", BigDecimal.ZERO,
                                GenderRestriction.NONE, pair, null, false));
                    }
                    int upperCount = totalUnits - lowerCount;
                    for (int index = 0; index < upperCount; index++) {
                        int row = (index / 3) + 1;
                        int slot = (index % 3) + 1;
                        String col = "U" + slot;
                        String pair = slot <= 2 ? "R" + row + "-U1<->R" + row + "-U2" : null;
                        units.add(new UnitInput("R" + row + "-" + col, "SLEEPER", new BigDecimal("1.25"),
                                "UPPER_DECK", row, col, "UPPER_BERTH", "HYBRID", new BigDecimal("150.00"),
                                GenderRestriction.NONE, pair, null, false));
                    }
                } else {
                    // AC Sleeper Double-Decker 2+1 (Lower & Upper decks with horizontal sleeper capsules)
                    for (int index = 0; index < totalUnits; index++) {
                        int row = (index / 6) + 1;
                        int slot = index % 6;
                        if (slot < 3) {
                            String col = "L" + (slot + 1);
                            String pair = slot < 2 ? "R" + row + "-L1<->R" + row + "-L2" : null;
                            units.add(new UnitInput("R" + row + "-" + col, "LOWER_SLEEPER", BigDecimal.ONE,
                                    "LOWER_DECK", row, col, "LOWER_BERTH", "SLEEPER_AC", BigDecimal.ZERO,
                                    GenderRestriction.NONE, pair, null, false));
                        } else {
                            String col = "U" + (slot - 2);
                            String pair = slot < 5 ? "R" + row + "-U1<->R" + row + "-U2" : null;
                            units.add(new UnitInput("R" + row + "-" + col, "UPPER_SLEEPER", new BigDecimal("1.05"),
                                    "UPPER_DECK", row, col, "UPPER_BERTH", "SLEEPER_AC", BigDecimal.ZERO,
                                    GenderRestriction.NONE, pair, null, false));
                        }
                    }
                }
            }
            case RAILWAY -> {
                String cls = nonBlank(coachClass, "3A").toUpperCase(Locale.ROOT);
                boolean isChairCar = cls.contains("CC") || cls.contains("EC") || cls.contains("EV") || cls.contains("2S") || cls.contains("VB");
                if (isChairCar) {
                    boolean exec = cls.contains("EC") || cls.contains("EV");
                    String[] cols = exec ? new String[]{"A", "B", "C", "D"} : new String[]{"A", "B", "C", "D", "E"};
                    String coachCode = exec ? "E1" : (cls.contains("VB") ? "V1" : "C1");
                    for (int index = 0; index < totalUnits; index++) {
                        int row = (index / cols.length) + 1;
                        String col = cols[index % cols.length];
                        String seatType = (col.equals("A") || col.equals(cols[cols.length - 1])) ? "WINDOW" : (col.equals("C") || col.equals("B") ? "AISLE" : "MIDDLE");
                        units.add(new UnitInput(coachCode + "-" + row + col, cls, exec ? new BigDecimal("1.60") : BigDecimal.ONE,
                                null, row, col, seatType, cls, BigDecimal.ZERO, GenderRestriction.NONE, null, coachCode, false));
                    }
                } else if ("2A".equalsIgnoreCase(cls)) {
                    // 2AC 6-berth bays: LB, UB, LB, UB, SL, SU
                    String[] bTypes = {"LOWER_BERTH", "UPPER_BERTH", "LOWER_BERTH", "UPPER_BERTH", "SIDE_LOWER", "SIDE_UPPER"};
                    String coachCode = "A1";
                    for (int index = 0; index < totalUnits; index++) {
                        int bay = (index / 6) + 1;
                        String type = bTypes[index % 6];
                        units.add(new UnitInput(coachCode + "-" + (index + 1) + " " + type.replace("_BERTH", ""), "2A", new BigDecimal("1.80"),
                                null, bay, String.valueOf((index % 6) + 1), type, "2A", BigDecimal.ZERO, GenderRestriction.NONE, null, coachCode, false));
                    }
                } else if ("1A".equalsIgnoreCase(cls)) {
                    // 1AC First AC Cabins & Coupes
                    String coachCode = "H1";
                    for (int index = 0; index < totalUnits; index++) {
                        int cabin = (index / 4) + 1;
                        String type = (index % 2 == 0) ? "LOWER_BERTH" : "UPPER_BERTH";
                        units.add(new UnitInput(coachCode + "-" + (index + 1) + " " + type.replace("_BERTH", ""), "1A", new BigDecimal("2.50"),
                                null, cabin, String.valueOf((index % 4) + 1), type, "1A", BigDecimal.ZERO, GenderRestriction.NONE, null, coachCode, false));
                    }
                } else {
                    // 3A, 3E, SL: 8-berth bays
                    String[] bTypes = {"LOWER_BERTH", "MIDDLE_BERTH", "UPPER_BERTH", "LOWER_BERTH", "MIDDLE_BERTH", "UPPER_BERTH", "SIDE_LOWER", "SIDE_UPPER"};
                    String coachCode = cls.contains("3A") ? "B1" : (cls.contains("3E") ? "M1" : "S1");
                    for (int index = 0; index < totalUnits; index++) {
                        int bay = (index / 8) + 1;
                        String type = bTypes[index % 8];
                        units.add(new UnitInput(coachCode + "-" + (index + 1) + " " + type.replace("_BERTH", ""), cls, BigDecimal.ONE,
                                null, bay, String.valueOf((index % 8) + 1), type, cls, BigDecimal.ZERO, GenderRestriction.NONE, null, coachCode, false));
                    }
                }
            }
            case WATERWAY -> {
                boolean ferry = "FERRY".equalsIgnoreCase(detail(details, "vesselType", ""));
                if (ferry) {
                    String[] seatTypes = {"WINDOW", "MIDDLE", "AISLE"};
                    for (int index = 0; index < totalUnits; index++) {
                        int row = (index / 6) + 1;
                        String column = String.valueOf((index % 6) + 1);
                        String deck = index < totalUnits / 2 ? "UPPER_AC_DECK" : "LOWER_DECK";
                        units.add(new UnitInput("SEAT-" + (101 + index), "FERRY_SEAT", BigDecimal.ONE,
                                deck, row, column, seatTypes[index % seatTypes.length], "FERRY",
                                BigDecimal.ZERO, GenderRestriction.NONE, null, null, false));
                    }
                } else {
                    // Cruise Ship: Executive Deck seats + Royal Cabin units + Balcony suites
                    for (int index = 0; index < totalUnits; index++) {
                        int slot = index % 4;
                        String tier = switch (slot) {
                            case 0 -> "ROYAL_CABIN";
                            case 1 -> "BALCONY_SUITE";
                            case 2 -> "OCEANVIEW_CABIN";
                            default -> "EXECUTIVE_DECK";
                        };
                        BigDecimal multiplier = switch (slot) {
                            case 0 -> new BigDecimal("2.50");
                            case 1 -> new BigDecimal("1.80");
                            case 2 -> new BigDecimal("1.30");
                            default -> BigDecimal.ONE;
                        };
                        String deck = switch (slot) {
                            case 0 -> "PROMENADE_DECK";
                            case 1 -> "UPPER_DECK";
                            default -> "OCEANVIEW_DECK";
                        };
                        units.add(new UnitInput("CABIN-" + (201 + index), tier, multiplier,
                                deck, (index / 4) + 1, String.valueOf(slot + 1), tier, "CABIN",
                                BigDecimal.ZERO, GenderRestriction.NONE, null, null, false));
                    }
                }
            }
            case ACCOMMODATION -> {
                // Hotels / Resorts: Deluxe, Suite, Villa room units
                String[] categories = {"DELUXE_ROOM", "FAMILY_SUITE", "VILLA_SUITE", "KING_ROOM"};
                BigDecimal[] mults = {BigDecimal.ONE, new BigDecimal("1.50"), new BigDecimal("2.20"), new BigDecimal("1.15")};
                for (int index = 0; index < totalUnits; index++) {
                    int catIdx = index % categories.length;
                    units.add(new UnitInput(String.format(Locale.ROOT, "ROOM-%03d", index + 101),
                            categories[catIdx], mults[catIdx], "FLOOR-" + ((index / 10) + 1), (index / 10) + 1,
                            String.valueOf((index % 10) + 1), categories[catIdx], "ROOM",
                            BigDecimal.ZERO, GenderRestriction.NONE, null, null, false));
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
        int total = Math.max(1, i.getTotalUnits());
        int available = Math.max(0, i.getAvailableUnits());
        double availabilityRatio = (double) available / total;

        int surgePct;
        String demandBadge;
        if (availabilityRatio <= 0.15) {
            surgePct = 20;
            demandBadge = "SELLING_FAST";
        } else if (availabilityRatio <= 0.30) {
            surgePct = 12;
            demandBadge = "HIGH_DEMAND";
        } else {
            surgePct = 0;
            demandBadge = "NORMAL";
        }

        boolean surgeActive = surgePct > 0;
        BigDecimal effectivePrice = surgeActive
                ? i.getBasePrice().multiply(BigDecimal.valueOf(1.0 + (surgePct / 100.0))).setScale(2, java.math.RoundingMode.HALF_UP)
                : i.getBasePrice();

        return new InventoryItemResponse(
                i.getId(), i.getInventoryType(), i.getTitle(), i.getOperatorName(),
                i.getOrigin(), i.getDestination(), i.getDepartureTime(), i.getArrivalTime(),
                i.getBasePrice(), effectivePrice, surgeActive,
                i.getTotalUnits(), i.getAvailableUnits(), i.getStatus(), i.getModeDetails(),
                surgePct, demandBadge,
                i.getOperationalStatus() != null ? i.getOperationalStatus() : "ON_TIME",
                i.getDelayMinutes(), i.getAdvisoryNote(), i.getMetadataJson()
        );
    }
}