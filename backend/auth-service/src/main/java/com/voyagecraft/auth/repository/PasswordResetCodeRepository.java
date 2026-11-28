package com.voyagecraft.auth.repository;

import com.voyagecraft.auth.entity.PasswordResetCode;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface PasswordResetCodeRepository extends JpaRepository<PasswordResetCode, UUID> {
    Optional<PasswordResetCode> findFirstByUser_IdAndUsedFalseOrderByCreatedAtDesc(UUID userId);
}
