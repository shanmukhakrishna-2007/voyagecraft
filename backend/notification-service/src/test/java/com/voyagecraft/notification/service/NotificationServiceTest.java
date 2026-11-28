package com.voyagecraft.notification.service;

import com.voyagecraft.notification.dto.NotificationDtos.SendNotificationRequest;
import com.voyagecraft.notification.entity.Notification;
import com.voyagecraft.notification.repository.NotificationRepository;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.mail.javamail.JavaMailSender;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.Properties;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {

    @Mock
    private NotificationRepository repository;

    @Mock
    private JavaMailSender mailSender;

    @Test
    void persistsNotificationAndSkipsEmailWhenSmtpIsUnset() {
        when(repository.save(any(Notification.class))).thenAnswer(invocation -> invocation.getArgument(0));
        NotificationService service = new NotificationService(repository, Optional.of(mailSender), "", "");

        Notification saved = service.send(new SendNotificationRequest(
                UUID.randomUUID(), "customer@example.com", "support", "Ticket received", "We received your request."
        ));

        assertEquals("SUPPORT", saved.getCategory());
        assertEquals("customer@example.com", saved.getRecipientEmail());
        verify(repository).save(any(Notification.class));
        verifyNoInteractions(mailSender);
    }

    @Test
    void sendsReceiptWhenSmtpIsConfiguredAndRecipientIsPresent() throws Exception {
        when(repository.save(any(Notification.class))).thenAnswer(invocation -> invocation.getArgument(0));
        MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
        NotificationService service = new NotificationService(
                repository, Optional.of(mailSender), "smtp.example.com", "receipts@example.com"
        );

        service.send(new SendNotificationRequest(
                null, "customer@example.com", "SUPPORT", "Ticket received", "We received your request."
        ));

        ArgumentCaptor<MimeMessage> sentMessage = ArgumentCaptor.forClass(MimeMessage.class);
        verify(mailSender).send(sentMessage.capture());
        assertEquals("customer@example.com", sentMessage.getValue().getAllRecipients()[0].toString());
    }

    @Test
    void directEmailDoesNotPersistANotification() throws Exception {
        MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
        NotificationService service = new NotificationService(
                repository, Optional.of(mailSender), "smtp.example.com", "receipts@example.com"
        );

        assertTrue(service.sendEmail(
                "customer@example.com", "Password reset", "Your reset code is 123456."
        ));

        verify(mailSender).send(mimeMessage);
        verifyNoInteractions(repository);
    }
}
