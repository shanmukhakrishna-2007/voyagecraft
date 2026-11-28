package com.voyagecraft.inventory.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "seat_locks")
public class SeatLock {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "booking_reference", nullable = false, length = 64)
    private String bookingReference;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "inventory_id", nullable = false)
    private InventoryItem inventoryItem;

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "unit_ids", nullable = false, columnDefinition = "uuid[]")
    private UUID[] unitIds;

    @Column(name = "units_count", nullable = false)
    private int unitsCount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private LockStatus status = LockStatus.HELD;

    @Column(name = "expires_at", nullable = false)
    private OffsetDateTime expiresAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public UUID getId() { return id; }
    public String getBookingReference() { return bookingReference; }
    public void setBookingReference(String bookingReference) { this.bookingReference = bookingReference; }
    public InventoryItem getInventoryItem() { return inventoryItem; }
    public void setInventoryItem(InventoryItem inventoryItem) { this.inventoryItem = inventoryItem; }
    public UUID[] getUnitIds() { return unitIds; }
    public void setUnitIds(UUID[] unitIds) { this.unitIds = unitIds; }
    public int getUnitsCount() { return unitsCount; }
    public void setUnitsCount(int unitsCount) { this.unitsCount = unitsCount; }
    public LockStatus getStatus() { return status; }
    public void setStatus(LockStatus status) { this.status = status; }
    public OffsetDateTime getExpiresAt() { return expiresAt; }
    public void setExpiresAt(OffsetDateTime expiresAt) { this.expiresAt = expiresAt; }
}