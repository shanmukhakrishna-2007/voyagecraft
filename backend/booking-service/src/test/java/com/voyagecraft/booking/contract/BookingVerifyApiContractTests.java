package com.voyagecraft.booking.contract;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.voyagecraft.booking.controller.BookingController;
import com.voyagecraft.booking.dto.BookingDtos.VerifyTicketRequest;
import com.voyagecraft.booking.dto.BookingDtos.VerifyTicketResponse;
import com.voyagecraft.booking.service.BookingSagaService;
import com.voyagecraft.booking.service.BookingSseService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = BookingController.class)
class BookingVerifyApiContractTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private BookingSagaService sagaService;

    @MockBean
    private BookingSseService sseService;

    @Test
    @DisplayName("POST /api/bookings/verify-ticket - returns 401 Unauthorized when unauthenticated")
    void verifyTicket_unauthenticated_returns401() throws Exception {
        VerifyTicketRequest request = new VerifyTicketRequest("VC-2026-TEST01", null, null);

        mockMvc.perform(post("/api/bookings/verify-ticket")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("POST /api/bookings/verify-ticket - returns 403 Forbidden for CUSTOMER role")
    void verifyTicket_customerRole_returns403() throws Exception {
        VerifyTicketRequest request = new VerifyTicketRequest("VC-2026-TEST01", null, null);

        mockMvc.perform(post("/api/bookings/verify-ticket")
                        .header("X-User-Role", "CUSTOMER")
                        .header("X-User-Email", "customer@voyagecraft.io")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("POST /api/bookings/verify-ticket - returns 200 VALID on first successful scan")
    void verifyTicket_firstScan_returnsValid() throws Exception {
        UUID bookingId = UUID.randomUUID();
        VerifyTicketRequest request = new VerifyTicketRequest("VC-2026-VALID01", null, null);
        OffsetDateTime checkInTime = OffsetDateTime.now();

        VerifyTicketResponse validResponse = new VerifyTicketResponse(
                true,
                "VALID",
                "VALID BOARDING PASS",
                "VC-2026-VALID01",
                bookingId,
                "AIRWAY",
                List.of("Aarav Sharma"),
                List.of("12A"),
                "DEL",
                "BOM",
                checkInTime.plusHours(2),
                checkInTime,
                "gate-ops@voyagecraft.io"
        );

        when(sagaService.verifyTicket(any(VerifyTicketRequest.class), eq("gate-ops@voyagecraft.io")))
                .thenReturn(validResponse);

        mockMvc.perform(post("/api/bookings/verify-ticket")
                        .header("X-User-Role", "ADMIN")
                        .header("X-User-Email", "gate-ops@voyagecraft.io")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid", is(true)))
                .andExpect(jsonPath("$.verdict", is("VALID")))
                .andExpect(jsonPath("$.pnr", is("VC-2026-VALID01")))
                .andExpect(jsonPath("$.checkedInBy", is("gate-ops@voyagecraft.io")));
    }

    @Test
    @DisplayName("POST /api/bookings/verify-ticket - returns 200 ALREADY_USED on duplicate scan")
    void verifyTicket_duplicateScan_returnsAlreadyUsed() throws Exception {
        UUID bookingId = UUID.randomUUID();
        VerifyTicketRequest request = new VerifyTicketRequest("VC-2026-DUP01", null, null);
        OffsetDateTime originalCheckIn = OffsetDateTime.now().minusMinutes(15);

        VerifyTicketResponse dupResponse = new VerifyTicketResponse(
                false,
                "ALREADY_USED",
                "TICKET ALREADY SCANNED & CHECKED IN",
                "VC-2026-DUP01",
                bookingId,
                "RAILWAY",
                List.of("Priya Patel"),
                List.of("B1-21"),
                "NDLS",
                "BSB",
                originalCheckIn.plusHours(3),
                originalCheckIn,
                "gate-scanner-02@voyagecraft.io"
        );

        when(sagaService.verifyTicket(any(VerifyTicketRequest.class), eq("gate-ops@voyagecraft.io")))
                .thenReturn(dupResponse);

        mockMvc.perform(post("/api/bookings/verify-ticket")
                        .header("X-User-Role", "ADMIN")
                        .header("X-User-Email", "gate-ops@voyagecraft.io")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid", is(false)))
                .andExpect(jsonPath("$.verdict", is("ALREADY_USED")))
                .andExpect(jsonPath("$.pnr", is("VC-2026-DUP01")));
    }

    @Test
    @DisplayName("POST /api/bookings/verify-ticket - returns 200 INVALID for unknown PNR")
    void verifyTicket_unknownPnr_returnsInvalid() throws Exception {
        VerifyTicketRequest request = new VerifyTicketRequest("VC-2026-UNKNOWN", null, null);

        VerifyTicketResponse invalidResponse = new VerifyTicketResponse(
                false,
                "INVALID",
                "Ticket not found in VoyageCraft system",
                "VC-2026-UNKNOWN",
                null,
                null,
                List.of(),
                List.of(),
                null,
                null,
                null,
                null,
                null
        );

        when(sagaService.verifyTicket(any(VerifyTicketRequest.class), eq("gate-ops@voyagecraft.io")))
                .thenReturn(invalidResponse);

        mockMvc.perform(post("/api/bookings/verify-ticket")
                        .header("X-User-Role", "ADMIN")
                        .header("X-User-Email", "gate-ops@voyagecraft.io")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid", is(false)))
                .andExpect(jsonPath("$.verdict", is("INVALID")))
                .andExpect(jsonPath("$.message", is("Ticket not found in VoyageCraft system")));
    }
}
