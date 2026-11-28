package com.voyagecraft.payment.repository;

import com.voyagecraft.payment.entity.Transaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TransactionRepository extends JpaRepository<Transaction, UUID> {
    Optional<Transaction> findByIdempotencyKey(String idempotencyKey);
    Optional<Transaction> findByBookingId(UUID bookingId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Transaction t where t.bookingId = :bookingId")
    Optional<Transaction> findByBookingIdForUpdate(@Param("bookingId") UUID bookingId);
    List<Transaction> findByUserIdOrderByCreatedAtDesc(UUID userId);
}
