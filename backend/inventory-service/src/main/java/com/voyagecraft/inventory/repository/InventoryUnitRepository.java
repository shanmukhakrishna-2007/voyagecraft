package com.voyagecraft.inventory.repository;

import com.voyagecraft.inventory.entity.InventoryUnit;
import com.voyagecraft.inventory.entity.UnitStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface InventoryUnitRepository extends JpaRepository<InventoryUnit, UUID> {

    List<InventoryUnit> findByIdInAndInventoryItemId(Collection<UUID> ids, UUID inventoryItemId);

    List<InventoryUnit> findByInventoryItemIdAndStatus(UUID inventoryItemId, UnitStatus status);

    List<InventoryUnit> findByInventoryItemIdOrderByUnitLabelAsc(UUID inventoryItemId);

    List<InventoryUnit> findByIdIn(Collection<UUID> ids);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM InventoryUnit u WHERE u.inventoryItem.id = :itemId AND u.id IN :unitIds ORDER BY u.id ASC")
    List<InventoryUnit> findAllForBatchLock(@Param("itemId") UUID itemId, @Param("unitIds") Collection<UUID> unitIds);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM InventoryUnit u WHERE u.inventoryItem.id = :itemId AND u.coachClass = :coachClass ORDER BY u.coachCode ASC, u.bayNumber ASC, u.rowNumber ASC")
    List<InventoryUnit> findAllByCoachClassForUpdate(@Param("itemId") UUID itemId, @Param("coachClass") String coachClass);

    @Query("SELECT u FROM InventoryUnit u WHERE u.status = com.voyagecraft.inventory.entity.UnitStatus.RESERVED AND u.lockedUntil < :now")
    List<InventoryUnit> findExpiredLocks(@Param("now") OffsetDateTime now);
}