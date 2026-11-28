package com.voyagecraft.auth.service;

import com.voyagecraft.auth.dto.AuthDtos.*;
import com.voyagecraft.auth.entity.PasswordResetCode;
import com.voyagecraft.auth.entity.RefreshToken;
import com.voyagecraft.auth.entity.SavedTraveler;
import com.voyagecraft.auth.entity.User;
import com.voyagecraft.auth.repository.PasswordResetCodeRepository;
import com.voyagecraft.auth.repository.RefreshTokenRepository;
import com.voyagecraft.auth.repository.SavedTravelerRepository;
import com.voyagecraft.auth.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class AccountService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String RESET_MESSAGE = "If the email is registered, a reset code has been sent.";

    private final UserRepository userRepository;
    private final SavedTravelerRepository savedTravelerRepository;
    private final PasswordResetCodeRepository resetCodeRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final RestClient notificationClient;

    public AccountService(UserRepository userRepository,
                          SavedTravelerRepository savedTravelerRepository,
                          PasswordResetCodeRepository resetCodeRepository,
                          RefreshTokenRepository refreshTokenRepository,
                          PasswordEncoder passwordEncoder,
                          @Value("${services.notification.base-url:http://localhost:8087}") String notificationBaseUrl) {
        this.userRepository = userRepository;
        this.savedTravelerRepository = savedTravelerRepository;
        this.resetCodeRepository = resetCodeRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.notificationClient = RestClient.create(notificationBaseUrl);
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(UUID userId) {
        return toProfile(findUser(userId));
    }

    @Transactional
    public UserProfileResponse updateProfile(UUID userId, ProfileUpdateRequest request) {
        User user = findUser(userId);
        if (request.fullName() != null && !request.fullName().isBlank()) {
            user.setFullName(request.fullName().trim());
        }
        if (request.phone() != null) {
            user.setPhone(request.phone().trim().isEmpty() ? null : request.phone().trim());
        }
        if (request.newPassword() != null && !request.newPassword().isBlank()) {
            if (request.currentPassword() == null
                    || !passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Current password is incorrect");
            }
            user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
            List<RefreshToken> activeTokens = refreshTokenRepository.findByUser_IdAndRevokedFalse(userId);
            activeTokens.forEach(token -> token.setRevoked(true));
            refreshTokenRepository.saveAll(activeTokens);
        }
        return toProfile(userRepository.save(user));
    }

    @Transactional(readOnly = true)
    public List<SavedTravelerResponse> listTravelers(UUID userId) {
        return savedTravelerRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toTraveler)
                .toList();
    }

    @Transactional
    public SavedTravelerResponse createTraveler(UUID userId, SavedTravelerRequest request) {
        SavedTraveler traveler = new SavedTraveler();
        traveler.setUserId(userId);
        traveler.setFullName(request.fullName().trim());
        traveler.setEmail(request.email().trim().toLowerCase());
        traveler.setPhone(request.phone());
        traveler.setRelationship(request.relationship());
        return toTraveler(savedTravelerRepository.save(traveler));
    }

    @Transactional
    public void deleteTraveler(UUID userId, UUID travelerId) {
        SavedTraveler traveler = savedTravelerRepository.findByIdAndUserId(travelerId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Saved traveler not found"));
        savedTravelerRepository.delete(traveler);
    }

    @Transactional
    public MessageResponse requestPasswordReset(ForgotPasswordRequest request) {
        User user = userRepository.findByEmailIgnoreCase(request.email().trim()).orElse(null);
        if (user == null) {
            return new MessageResponse(RESET_MESSAGE);
        }

        String code = String.format("%06d", RANDOM.nextInt(1_000_000));
        PasswordResetCode resetCode = new PasswordResetCode();
        resetCode.setUser(user);
        resetCode.setCodeHash(passwordEncoder.encode(code));
        resetCode.setExpiresAt(OffsetDateTime.now().plusMinutes(10));
        resetCodeRepository.save(resetCode);

        try {
            notificationClient.post()
                    .uri("/api/notifications/internal/email")
                    .body(new ResetEmailRequest(
                            user.getEmail(),
                            "VoyageCraft password reset",
                            "Your password reset code is " + code + ". It expires in 10 minutes."
                    ))
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            // Non-blocking notification failure; reset token is safely stored in database
        }
        return new MessageResponse(RESET_MESSAGE);
    }

    @Transactional(noRollbackFor = ResponseStatusException.class)
    public MessageResponse resetPassword(ResetPasswordRequest request) {
        User user = userRepository.findByEmailIgnoreCase(request.email().trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid or expired reset code"));
        PasswordResetCode resetCode = resetCodeRepository
                .findFirstByUser_IdAndUsedFalseOrderByCreatedAtDesc(user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid or expired reset code"));
        if (resetCode.getExpiresAt().isBefore(OffsetDateTime.now()) || resetCode.getAttempts() >= 5) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid or expired reset code");
        }
        if (!passwordEncoder.matches(request.code(), resetCode.getCodeHash())) {
            resetCode.setAttempts(resetCode.getAttempts() + 1);
            resetCodeRepository.save(resetCode);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid or expired reset code");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
        resetCode.setUsed(true);
        resetCodeRepository.save(resetCode);
        List<RefreshToken> activeTokens = refreshTokenRepository.findByUser_IdAndRevokedFalse(user.getId());
        activeTokens.forEach(token -> token.setRevoked(true));
        refreshTokenRepository.saveAll(activeTokens);
        return new MessageResponse("Password has been reset. Please sign in again.");
    }

    private User findUser(UUID userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    private UserProfileResponse toProfile(User user) {
        return new UserProfileResponse(user.getId(), user.getFullName(), user.getEmail(), user.getPhone(), user.getRole());
    }

    private SavedTravelerResponse toTraveler(SavedTraveler traveler) {
        return new SavedTravelerResponse(
                traveler.getId(), traveler.getFullName(), traveler.getEmail(), traveler.getPhone(), traveler.getRelationship()
        );
    }

    private record ResetEmailRequest(String recipientEmail, String subject, String body) {}
}
