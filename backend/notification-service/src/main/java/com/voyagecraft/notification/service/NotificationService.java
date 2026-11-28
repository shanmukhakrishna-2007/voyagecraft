package com.voyagecraft.notification.service;

import com.voyagecraft.notification.dto.NotificationDtos.SendNotificationRequest;
import com.voyagecraft.notification.entity.Notification;
import com.voyagecraft.notification.repository.NotificationRepository;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.logging.Logger;

@Service
public class NotificationService {

    private static final Logger LOGGER = Logger.getLogger(NotificationService.class.getName());

    private final NotificationRepository repo;
    private final Optional<JavaMailSender> mailSender;
    private final String mailHost;
    private final String mailFrom;
    private final List<SseEmitter> emitters = new CopyOnWriteArrayList<>();

    public NotificationService(NotificationRepository repo,
                               Optional<JavaMailSender> mailSender,
                               @Value("${spring.mail.host:}") String mailHost,
                               @Value("${app.notification.mail.from:}") String mailFrom) {
        this.repo = repo;
        this.mailSender = mailSender;
        this.mailHost = mailHost;
        this.mailFrom = mailFrom;
    }

    public SseEmitter subscribe() {
        SseEmitter emitter = new SseEmitter(0L);
        emitters.add(emitter);
        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> emitters.remove(emitter));
        emitter.onError(e -> emitters.remove(emitter));
        return emitter;
    }

    @Transactional
    public Notification send(SendNotificationRequest req) {
        Notification n = new Notification();
        n.setUserId(req.userId());
        n.setRecipientEmail(req.recipientEmail() != null ? req.recipientEmail().trim() : null);
        n.setCategory(req.category().toUpperCase());
        n.setTitle(req.title());
        n.setMessage(req.message());
        n = repo.save(n);
        sendEmailReceipt(n);

        if (n.getUserId() == null && n.getRecipientEmail() == null) {
            for (SseEmitter emitter : emitters) {
                try {
                    emitter.send(SseEmitter.event().name("notification").data(n));
                } catch (IOException ex) {
                    emitters.remove(emitter);
                }
            }
        }
        return n;
    }

    private void sendEmailReceipt(Notification notification) {
        sendEmail(notification.getRecipientEmail(), notification.getTitle(), notification.getMessage());
    }

    public boolean sendEmail(String recipientEmail, String subject, String body) {
        if (mailHost.isBlank() || mailFrom.isBlank()
                || recipientEmail == null || recipientEmail.isBlank()
                || mailSender.isEmpty()) {
            return false;
        }

        try {
            MimeMessage message = mailSender.get().createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, false, "UTF-8");
            helper.setFrom(mailFrom);
            helper.setTo(recipientEmail);
            helper.setSubject(subject);
            helper.setText(body, false);
            mailSender.get().send(message);
            return true;
        } catch (MailException | MessagingException ex) {
            LOGGER.warning("SMTP receipt could not be sent; the notification remains stored.");
            return false;
        }
    }

    public List<Notification> getForUser(UUID userId, String email) {
        return repo.findVisibleToUser(userId, email);
    }

    @Transactional
    public Map<String, Object> markRead(UUID id) {
        Notification n = repo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found"));
        n.setRead(true);
        repo.save(n);
        return Map.of("id", id, "read", true);
    }
}