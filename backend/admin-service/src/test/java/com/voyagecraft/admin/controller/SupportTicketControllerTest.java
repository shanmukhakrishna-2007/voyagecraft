package com.voyagecraft.admin.controller;

import com.voyagecraft.admin.entity.SupportTicket;
import com.voyagecraft.admin.repository.SupportTicketRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class SupportTicketControllerTest {

    @Mock
    private SupportTicketRepository repository;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new SupportTicketController(repository)).build();
    }

    @Test
    void createsTicketForAuthenticatedCustomerAndStoresMessage() throws Exception {
        UUID userId = UUID.randomUUID();
        when(repository.save(any(SupportTicket.class))).thenAnswer(invocation -> invocation.getArgument(0));

        mockMvc.perform(post("/api/support/tickets")
                        .header("X-User-Id", userId)
                        .header("X-User-Role", "CUSTOMER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"subject":"Booking help","description":"Please help with my booking."}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.userId").value(userId.toString()))
                .andExpect(jsonPath("$.message").value("Please help with my booking."));

        ArgumentCaptor<SupportTicket> ticketCaptor = ArgumentCaptor.forClass(SupportTicket.class);
        verify(repository).save(ticketCaptor.capture());
        assertEquals(userId, ticketCaptor.getValue().getUserId());
        assertEquals("Booking help", ticketCaptor.getValue().getSubject());
    }

    @Test
    void listsOnlyAuthenticatedCustomersTickets() throws Exception {
        UUID userId = UUID.randomUUID();
        when(repository.findAllByUserIdOrderByCreatedAtDesc(userId)).thenReturn(List.of());

        mockMvc.perform(get("/api/support/tickets")
                        .header("X-User-Id", userId)
                        .header("X-User-Role", "CUSTOMER"))
                .andExpect(status().isOk())
                .andExpect(content().json("[]"));

        verify(repository).findAllByUserIdOrderByCreatedAtDesc(userId);
    }

    @Test
    void rejectsNonCustomerTicketAccess() throws Exception {
        mockMvc.perform(get("/api/support/tickets")
                        .header("X-User-Id", UUID.randomUUID())
                        .header("X-User-Role", "ADMIN"))
                .andExpect(status().isForbidden());

        verifyNoInteractions(repository);
    }
}
