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
}
