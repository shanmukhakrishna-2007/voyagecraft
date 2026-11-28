package com.voyagecraft.inventory.repository;

import com.voyagecraft.inventory.entity.LockStatus;
import com.voyagecraft.inventory.entity.SeatLock;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public interface SeatLockRepository extends JpaRepository<SeatLock, UUID> {
    List<SeatLock> findByStatusAndExpiresAtBefore(LockStatus status, OffsetDateTime time);
    List<SeatLock> findByBookingReferenceAndInventoryItemId(String bookingReference, UUID inventoryId);
}