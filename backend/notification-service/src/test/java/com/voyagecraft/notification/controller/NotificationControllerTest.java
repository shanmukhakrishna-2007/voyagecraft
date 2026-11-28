package com.voyagecraft.notification.controller;

import com.voyagecraft.notification.service.NotificationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class NotificationControllerTest {

    @Mock
    private NotificationService service;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new NotificationController(service)).build();
    }

    @Test
    void internalEmailEndpointSendsRequestedContentWithoutCreatingNotification() throws Exception {
        when(service.sendEmail("customer@example.com", "Password reset", "Your reset code is 123456."))
                .thenReturn(true);

        mockMvc.perform(post("/api/notifications/internal/email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "recipientEmail":"customer@example.com",
                                  "subject":"Password reset",
                                  "body":"Your reset code is 123456."
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sent").value(true));

        verify(service).sendEmail("customer@example.com", "Password reset", "Your reset code is 123456.");
    }
}
