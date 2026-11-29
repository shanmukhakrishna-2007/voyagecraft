package com.voyagecraft.inventory.contract;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.voyagecraft.inventory.controller.InventoryController;
import com.voyagecraft.inventory.dto.InventoryDtos.InventoryItemResponse;
import com.voyagecraft.inventory.dto.InventoryDtos.UpdateOperationalStatusRequest;
import com.voyagecraft.inventory.entity.InventoryStatus;
import com.voyagecraft.inventory.entity.InventoryType;
import com.voyagecraft.inventory.service.BatchSeatAllocationService;
import com.voyagecraft.inventory.service.InventoryService;
import com.voyagecraft.inventory.service.InventorySseService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = InventoryController.class)
class InventoryApiContractTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private InventoryService inventoryService;

    @MockBean
    private InventorySseService sseService;

    @MockBean
    private BatchSeatAllocationService batchSeatAllocationService;

    @Test
    @DisplayName("GET /api/inventory contract test - validates all production schema fields")
    void searchInventory_returnsContractFields() throws Exception {
        UUID itemId = UUID.fromString("11111111-1111-1111-1111-111111111101");
        OffsetDateTime now = OffsetDateTime.now();

        InventoryItemResponse sampleItem = new InventoryItemResponse(
                itemId,
                InventoryType.AIRWAY,
                "IndiGo 6E-2041",
                "IndiGo Airlines",
                "DEL",
                "BOM",
                now.plusDays(1),
                now.plusDays(1).plusHours(2),
                BigDecimal.valueOf(4200),
                BigDecimal.valueOf(5040),
                true,
                180,
                24,
                InventoryStatus.ACTIVE,
                Map.of("aircraft", "A321neo"),
                20,
                "SELLING_FAST",
                "ON_TIME",
                0,
                null,
                null
        );

        when(inventoryService.search(any(), any())).thenReturn(List.of(sampleItem));

        mockMvc.perform(get("/api/inventory")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id", is(itemId.toString())))
                .andExpect(jsonPath("$[0].title", is("IndiGo 6E-2041")))
                .andExpect(jsonPath("$[0].inventoryType", is("AIRWAY")))
                .andExpect(jsonPath("$[0].basePrice", is(4200)))
                .andExpect(jsonPath("$[0].effectivePrice", is(5040)))
                .andExpect(jsonPath("$[0].surgePct", is(20)))
                .andExpect(jsonPath("$[0].demandBadge", is("SELLING_FAST")))
                .andExpect(jsonPath("$[0].totalUnits", is(180)))
                .andExpect(jsonPath("$[0].availableUnits", is(24)))
                .andExpect(jsonPath("$[0].operationalStatus", is("ON_TIME")));
    }

    @Test
    @DisplayName("PATCH /api/inventory/{id}/operational-status - returns 401 Unauthorized if role missing")
    void updateOperationalStatus_missingRole_returns401() throws Exception {
        UUID itemId = UUID.randomUUID();
        UpdateOperationalStatusRequest request = new UpdateOperationalStatusRequest("DELAYED", 45, "Traffic delay");

        mockMvc.perform(patch("/api/inventory/{id}/operational-status", itemId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("PATCH /api/inventory/{id}/operational-status - returns 403 Forbidden for CUSTOMER role")
    void updateOperationalStatus_customerRole_returns403() throws Exception {
        UUID itemId = UUID.randomUUID();
        UpdateOperationalStatusRequest request = new UpdateOperationalStatusRequest("DELAYED", 45, "Traffic delay");

        mockMvc.perform(patch("/api/inventory/{id}/operational-status", itemId)
                        .header("X-User-Role", "CUSTOMER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("PATCH /api/inventory/{id}/operational-status - returns 200 OK and updated status for ADMIN role")
    void updateOperationalStatus_adminRole_returns200() throws Exception {
        UUID itemId = UUID.randomUUID();
        OffsetDateTime now = OffsetDateTime.now();
        UpdateOperationalStatusRequest request = new UpdateOperationalStatusRequest("DELAYED", 45, "Dense fog advisory");

        InventoryItemResponse updatedResponse = new InventoryItemResponse(
                itemId,
                InventoryType.AIRWAY,
                "IndiGo 6E-2041",
                "IndiGo Airlines",
                "DEL",
                "BOM",
                now.plusDays(1),
                now.plusDays(1).plusHours(2),
                BigDecimal.valueOf(4200),
                BigDecimal.valueOf(4200),
                false,
                180,
                120,
                InventoryStatus.ACTIVE,
                Map.of(),
                0,
                "NORMAL",
                "DELAYED",
                45,
                "Dense fog advisory",
                null
        );

        when(inventoryService.updateOperationalStatus(eq(itemId), eq("DELAYED"), eq(45), eq("Dense fog advisory")))
                .thenReturn(updatedResponse);

        mockMvc.perform(patch("/api/inventory/{id}/operational-status", itemId)
                        .header("X-User-Role", "ADMIN")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id", is(itemId.toString())))
                .andExpect(jsonPath("$.operationalStatus", is("DELAYED")))
                .andExpect(jsonPath("$.delayMinutes", is(45)))
                .andExpect(jsonPath("$.advisoryNote", is("Dense fog advisory")));
    }
}
