package com.voyagecraft.inventory.repository;

import com.voyagecraft.inventory.entity.InventoryItem;
import com.voyagecraft.inventory.entity.InventoryStatus;
import com.voyagecraft.inventory.entity.InventoryType;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InventoryItemRepository extends JpaRepository<InventoryItem, UUID> {
    List<InventoryItem> findByInventoryTypeAndStatusNot(InventoryType type, InventoryStatus status);
    List<InventoryItem> findByDestinationContainingIgnoreCaseAndStatusNot(String destination, InventoryStatus status);
    List<InventoryItem> findByInventoryTypeAndDestinationContainingIgnoreCaseAndStatusNot(
            InventoryType type, String destination, InventoryStatus status);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select item from InventoryItem item where item.id = :id")
    Optional<InventoryItem> findByIdForUpdate(@Param("id") UUID id);
}