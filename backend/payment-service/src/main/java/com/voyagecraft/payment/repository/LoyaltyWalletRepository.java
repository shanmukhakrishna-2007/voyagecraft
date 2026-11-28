package com.voyagecraft.payment.repository;

import com.voyagecraft.payment.entity.LoyaltyWallet;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface LoyaltyWalletRepository extends JpaRepository<LoyaltyWallet, UUID> {
    Optional<LoyaltyWallet> findByUserId(UUID userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select w from LoyaltyWallet w where w.userId = :userId")
    Optional<LoyaltyWallet> findByUserIdForUpdate(@Param("userId") UUID userId);
}
