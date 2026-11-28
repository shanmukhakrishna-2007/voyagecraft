package com.voyagecraft.inventory.controller;

import com.voyagecraft.inventory.dto.InventoryDtos.*;
import com.voyagecraft.inventory.entity.InventoryType;
import com.voyagecraft.inventory.service.BatchSeatAllocationService;
import com.voyagecraft.inventory.service.InventoryService;
import com.voyagecraft.inventory.service.InventorySseService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

@RestController
@RequestMapping("/api/inventory")
public class InventoryController {

    private final InventoryService inventoryService;
    private final InventorySseService sseService;
    private final BatchSeatAllocationService batchSeatAllocationService;

    public InventoryController(
            InventoryService inventoryService,
            InventorySseService sseService,
            BatchSeatAllocationService batchSeatAllocationService) {
        this.inventoryService = inventoryService;
        this.sseService = sseService;
        this.batchSeatAllocationService = batchSeatAllocationService;
    }

    @GetMapping
    public List<InventoryItemResponse> search(@RequestParam(required = false) InventoryType type,
                                              @RequestParam(required = false) String mode,
                                              @RequestParam(required = false) String destination) {
        if (mode != null && !mode.isBlank()) {
            InventoryType modeType = inventoryTypeForMode(mode);
            if (type != null && type != modeType) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Conflicting inventory type and mode");
            }
            type = modeType;
        }
        return inventoryService.search(type, destination);
    }

    @GetMapping("/{id}")
    public InventoryItemResponse getById(@PathVariable UUID id) {
        return inventoryService.getById(id);
    }

    @GetMapping("/{id}/units")
    public List<InventoryUnitResponse> getUnits(@PathVariable UUID id) {
        return inventoryService.getUnits(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public InventoryItemResponse create(@Valid @RequestBody CreateInventoryRequest request) {
        return inventoryService.create(request);
    }

    @PostMapping("/bulk")
    @ResponseStatus(HttpStatus.CREATED)
    public List<InventoryItemResponse> bulkCreate(
            @RequestHeader(value = "X-User-Role", required = false) String role,
            @Valid @RequestBody List<CreateInventoryRequest> requests) {
        if (role == null || role.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        if (!"ADMIN".equals(role) && !"SUPER_ADMIN".equals(role)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin or Super Admin role required");
        }
        return inventoryService.bulkCreate(requests);
    }

    @PatchMapping("/{id}/operational-status")
    public InventoryItemResponse updateOperationalStatus(
            @PathVariable UUID id,
            @RequestHeader(value = "X-User-Role", required = false) String role,
            @RequestBody UpdateOperationalStatusRequest req) {
        if (role == null || role.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        if (!"ADMIN".equals(role) && !"SUPER_ADMIN".equals(role)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin or Super Admin role required");
        }
        return inventoryService.updateOperationalStatus(id, req.operationalStatus(), req.delayMinutes(), req.advisoryNote());
    }

    @PostMapping(value = "/bulk-csv", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public List<InventoryItemResponse> bulkImportCsv(@RequestParam("file") MultipartFile file) {
        return inventoryService.bulkImportCsv(file);
    }

    @PostMapping({"/reserve", "/internal/reserve"})
    public ReserveResponse reserve(@Valid @RequestBody ReserveRequest request) {
        return inventoryService.reserve(request);
    }

    @PostMapping({"/locks/{lockId}/confirm", "/internal/locks/{lockId}/confirm"})
    public void confirmLock(@PathVariable UUID lockId) {
        inventoryService.confirmLock(lockId);
    }

    @PostMapping({"/locks/{lockId}/release", "/internal/locks/{lockId}/release"})
    public void releaseLock(@PathVariable UUID lockId) {
        inventoryService.releaseLock(lockId);
    }

    @PostMapping("/{id}/release-units")
    public ReleaseUnitsResponse releaseUnits(@PathVariable UUID id,
                                             @RequestBody ReleaseUnitsRequest request) {
        return inventoryService.releaseUnits(id, request);
    }

    @PostMapping("/batch-lock")
    public List<BatchSeatAllocationService.LockedUnitSummary> batchLock(
            @RequestBody BatchSeatAllocationService.BatchLockRequest request) {
        return batchSeatAllocationService.atomicBatchLock(request);
    }

    @PostMapping("/allocate-rail")
    public List<BatchSeatAllocationService.LockedUnitSummary> allocateRail(
            @RequestBody BatchSeatAllocationService.RailAllocateRequest request) {
        return batchSeatAllocationService.allocateRailBestFit(request);
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream() {
        return sseService.subscribe();
    }

    private InventoryType inventoryTypeForMode(String mode) {
        return switch (mode.trim().toUpperCase(Locale.ROOT)) {
            case "AIRWAY", "AIRWAYS", "FLIGHT", "FLIGHTS" -> InventoryType.AIRWAY;
            case "RAILWAY", "RAILWAYS", "TRAIN", "TRAINS" -> InventoryType.RAILWAY;
            case "ROADWAY", "ROADWAYS", "BUS", "BUSES" -> InventoryType.ROADWAY;
            case "WATERWAY", "WATERWAYS", "CRUISE", "FERRY" -> InventoryType.WATERWAY;
            case "STAY", "STAYS", "HOTEL", "HOTELS", "ACCOMMODATION" -> InventoryType.ACCOMMODATION;
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported mode: " + mode);
        };
    }
}