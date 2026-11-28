package com.voyagecraft.inventory.service;

import com.voyagecraft.inventory.dto.InventoryDtos.CreateInventoryRequest;
import com.voyagecraft.inventory.dto.InventoryDtos.InventoryUnitResponse;
import com.voyagecraft.inventory.dto.InventoryDtos.ReserveRequest;
import com.voyagecraft.inventory.entity.*;
import com.voyagecraft.inventory.repository.InventoryItemRepository;
import com.voyagecraft.inventory.repository.InventoryUnitRepository;
import com.voyagecraft.inventory.repository.SeatLockRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class InventoryServiceUnitBehaviorTests {

    @Mock
    private InventoryItemRepository itemRepo;

    @Mock
    private InventoryUnitRepository unitRepo;

    @Mock
    private SeatLockRepository lockRepo;

    @Mock
    private InventorySseService sseService;

    @InjectMocks
    private InventoryService inventoryService;

    @Test
    void createsDefaultAirwaySeatsWhenUnitsAreOmitted() {
        when(itemRepo.save(any(InventoryItem.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(unitRepo.save(any(InventoryUnit.class))).thenAnswer(invocation -> invocation.getArgument(0));

        inventoryService.create(new CreateInventoryRequest(
                InventoryType.AIRWAY, "Flight", "Carrier", "Origin", "Destination",
                null, null, new BigDecimal("100.00"), 2, Map.of(), null
        ));

        ArgumentCaptor<InventoryUnit> captor = ArgumentCaptor.forClass(InventoryUnit.class);
        verify(unitRepo, org.mockito.Mockito.times(2)).save(captor.capture());
        assertEquals(List.of("1A", "1B"), captor.getAllValues().stream().map(InventoryUnit::getUnitLabel).toList());
        assertEquals("MAIN", captor.getAllValues().get(0).getDeck());
        assertEquals("WINDOW", captor.getAllValues().get(0).getSeatType());
        assertEquals("MIDDLE", captor.getAllValues().get(1).getSeatType());
    }

    @Test
    void seedsDefaultUnitsOnFirstUnitsRead() {
        UUID inventoryId = UUID.randomUUID();
        InventoryItem item = new InventoryItem();
        item.setId(inventoryId);
        item.setInventoryType(InventoryType.AIRWAY);
        item.setTitle("Flight");
        item.setOperatorName("Carrier");
        item.setDestination("Destination");
        item.setBasePrice(new BigDecimal("100.00"));
        item.setTotalUnits(2);
        item.setAvailableUnits(2);
        when(itemRepo.findByIdForUpdate(inventoryId)).thenReturn(Optional.of(item));
        when(unitRepo.findByInventoryItemIdOrderByUnitLabelAsc(inventoryId)).thenReturn(List.of());

        List<InventoryUnitResponse> units = inventoryService.getUnits(inventoryId);

        assertEquals(List.of("1A", "1B"), units.stream().map(InventoryUnitResponse::unitLabel).toList());
        assertEquals("AVAILABLE", units.get(0).status());
        verify(unitRepo).saveAll(any());
    }

    @Test
    void rejectsMalePassengerBesideBookedFemaleEvenWhenFamilyOverrideIsSet() {
        UUID inventoryId = UUID.randomUUID();
        UUID selectedId = UUID.randomUUID();
        InventoryItem item = new InventoryItem();
        item.setId(inventoryId);
        item.setBasePrice(new BigDecimal("100.00"));
        item.setTotalUnits(2);
        item.setAvailableUnits(2);

        InventoryUnit selected = new InventoryUnit();
        selected.setUnitLabel("R1-L2");
        selected.setAdjacentUnitLabel("R1-L1<->R1-L2");
        ReflectionTestUtils.setField(selected, "id", selectedId);
        selected.setStatus(UnitStatus.AVAILABLE);

        InventoryUnit adjacent = new InventoryUnit();
        adjacent.setUnitLabel("R1-L1");
        adjacent.setStatus(UnitStatus.BOOKED);
        adjacent.setOccupantGender(OccupantGender.FEMALE);

        when(itemRepo.findById(inventoryId)).thenReturn(Optional.of(item));
        when(unitRepo.findByIdInAndInventoryItemId(List.of(selectedId), inventoryId)).thenReturn(List.of(selected));
        when(unitRepo.findByInventoryItemIdOrderByUnitLabelAsc(inventoryId)).thenReturn(List.of(adjacent, selected));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class, () ->
                inventoryService.reserve(new ReserveRequest(
                        "BOOKING-1", inventoryId, List.of(selectedId), 1, List.of("MALE"), true
                )));

        assertEquals(400, exception.getStatusCode().value());
        verify(unitRepo, never()).saveAll(any());
        verify(itemRepo, never()).save(any(InventoryItem.class));
    }

    @Test
    void appliesPassengerGendersInTheRequestedUnitOrder() {
        UUID inventoryId = UUID.randomUUID();
        UUID lowerId = UUID.randomUUID();
        UUID upperId = UUID.randomUUID();
        InventoryItem item = new InventoryItem();
        item.setId(inventoryId);
        item.setBasePrice(new BigDecimal("100.00"));
        item.setTotalUnits(2);
        item.setAvailableUnits(2);

        InventoryUnit lower = new InventoryUnit();
        lower.setUnitLabel("R1-L1");
        lower.setAdjacentUnitLabel("R1-L1<->R1-L2");
        lower.setGenderRestriction(GenderRestriction.FEMALE_ONLY);
        lower.setStatus(UnitStatus.AVAILABLE);
        ReflectionTestUtils.setField(lower, "id", lowerId);

        InventoryUnit upper = new InventoryUnit();
        upper.setUnitLabel("R1-L2");
        upper.setAdjacentUnitLabel("R1-L1<->R1-L2");
        upper.setStatus(UnitStatus.AVAILABLE);
        ReflectionTestUtils.setField(upper, "id", upperId);

        when(itemRepo.findById(inventoryId)).thenReturn(Optional.of(item));
        when(unitRepo.findByIdInAndInventoryItemId(List.of(upperId, lowerId), inventoryId))
                .thenReturn(List.of(lower, upper));
        when(unitRepo.findByInventoryItemIdOrderByUnitLabelAsc(inventoryId)).thenReturn(List.of(lower, upper));
        when(itemRepo.save(any(InventoryItem.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(lockRepo.save(any(SeatLock.class))).thenAnswer(invocation -> invocation.getArgument(0));

        inventoryService.reserve(new ReserveRequest(
                "BOOKING-2", inventoryId, List.of(upperId, lowerId), 2,
                List.of("MALE", "FEMALE"), true
        ));

        assertEquals(OccupantGender.FEMALE, lower.getOccupantGender());
        assertEquals(OccupantGender.MALE, upper.getOccupantGender());
    }

    @Test
    void dynamicSurgePricingAppliesTiersCorrectly() {
        UUID id = UUID.randomUUID();
        InventoryItem item = new InventoryItem();
        item.setId(id);
        item.setInventoryType(InventoryType.AIRWAY);
        item.setTitle("Test Surge Flight");
        item.setOperatorName("IndiGo");
        item.setOrigin("DEL");
        item.setDestination("BOM");
        item.setBasePrice(new BigDecimal("1000.00"));
        item.setTotalUnits(100);

        // Tier 1: Normal demand (50/100 = 0.50 > 0.30) -> 0% surge
        item.setAvailableUnits(50);
        when(itemRepo.findById(id)).thenReturn(Optional.of(item));
        var resNormal = inventoryService.getById(id);
        assertThat(resNormal.surgePct()).isEqualTo(0);
        assertThat(resNormal.demandBadge()).isEqualTo("NORMAL");
        assertThat(resNormal.effectivePrice()).isEqualByComparingTo("1000.00");
        assertThat(resNormal.surgeActive()).isFalse();

        // Tier 2: High demand (25/100 = 0.25 <= 0.30) -> 12% surge
        item.setAvailableUnits(25);
        var resHigh = inventoryService.getById(id);
        assertThat(resHigh.surgePct()).isEqualTo(12);
        assertThat(resHigh.demandBadge()).isEqualTo("HIGH_DEMAND");
        assertThat(resHigh.effectivePrice()).isEqualByComparingTo("1120.00");
        assertThat(resHigh.surgeActive()).isTrue();

        // Tier 3: Selling Fast (10/100 = 0.10 <= 0.15) -> 20% surge
        item.setAvailableUnits(10);
        var resSellingFast = inventoryService.getById(id);
        assertThat(resSellingFast.surgePct()).isEqualTo(20);
        assertThat(resSellingFast.demandBadge()).isEqualTo("SELLING_FAST");
        assertThat(resSellingFast.effectivePrice()).isEqualByComparingTo("1200.00");
        assertThat(resSellingFast.surgeActive()).isTrue();
    }

    @Test
    void generatesStructuredMultiRowAirwaysWithExitRow() {
        when(itemRepo.save(any(InventoryItem.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(unitRepo.save(any(InventoryUnit.class))).thenAnswer(invocation -> invocation.getArgument(0));

        inventoryService.create(new CreateInventoryRequest(
                InventoryType.AIRWAY, "Airways 3-3 Flight", "Air India", "DEL", "BLR",
                null, null, new BigDecimal("3500.00"), 36, Map.of(), null, "ECONOMY_3_3", null
        ));

        ArgumentCaptor<InventoryUnit> captor = ArgumentCaptor.forClass(InventoryUnit.class);
        verify(unitRepo, org.mockito.Mockito.times(36)).save(captor.capture());
        List<InventoryUnit> saved = captor.getAllValues();

        // Check Row 1 has Premium Economy and extra fee
        InventoryUnit seat1A = saved.get(0);
        assertThat(seat1A.getUnitLabel()).isEqualTo("1A");
        assertThat(seat1A.getRowNumber()).isEqualTo(1);
        assertThat(seat1A.getColLetter()).isEqualTo("A");
        assertThat(seat1A.getUnitTier()).isEqualTo("PREMIUM_ECONOMY");
        assertThat(seat1A.getExtraFee()).isEqualByComparingTo("299.00");

        // Check middle exit row (totalRows = 6 -> middleExitRow = 3)
        List<InventoryUnit> exitSeats = saved.stream().filter(InventoryUnit::isExitRow).toList();
        assertThat(exitSeats).isNotEmpty();
        assertThat(exitSeats.get(0).getRowNumber()).isEqualTo(3);
        assertThat(exitSeats.get(0).getExtraFee()).isEqualByComparingTo("499.00");
        assertThat(exitSeats.get(0).getUnitTier()).isEqualTo("EXTRA_LEGROOM");
    }

    @Test
    void generatesStructuredDoubleDeckerSleeperBusUnits() {
        when(itemRepo.save(any(InventoryItem.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(unitRepo.save(any(InventoryUnit.class))).thenAnswer(invocation -> invocation.getArgument(0));

        inventoryService.create(new CreateInventoryRequest(
                InventoryType.ROADWAY, "Volvo AC Sleeper", "Zingbus", "DEL", "JAI",
                null, null, new BigDecimal("800.00"), 12, Map.of(), null, "SLEEPER_DOUBLE_DECKER", null
        ));

        ArgumentCaptor<InventoryUnit> captor = ArgumentCaptor.forClass(InventoryUnit.class);
        verify(unitRepo, org.mockito.Mockito.times(12)).save(captor.capture());
        List<InventoryUnit> saved = captor.getAllValues();

        // 12 units = 2 rows of 6 (3 lower + 3 upper per row)
        List<InventoryUnit> lowerDeck = saved.stream().filter(u -> "LOWER_DECK".equals(u.getDeck())).toList();
        List<InventoryUnit> upperDeck = saved.stream().filter(u -> "UPPER_DECK".equals(u.getDeck())).toList();
        assertThat(lowerDeck).hasSize(6);
        assertThat(upperDeck).hasSize(6);

        // Lower deck L1 & L2 are paired
        InventoryUnit r1l1 = lowerDeck.get(0);
        assertThat(r1l1.getUnitLabel()).isEqualTo("R1-L1");
        assertThat(r1l1.getAdjacentUnitLabel()).isEqualTo("R1-L1<->R1-L2");
        assertThat(r1l1.getSeatType()).isEqualTo("LOWER_BERTH");

        // Upper deck U1 & U2 are paired
        InventoryUnit r1u1 = upperDeck.get(0);
        assertThat(r1u1.getUnitLabel()).isEqualTo("R1-U1");
        assertThat(r1u1.getAdjacentUnitLabel()).isEqualTo("R1-U1<->R1-U2");
        assertThat(r1u1.getSeatType()).isEqualTo("UPPER_BERTH");
    }
}
