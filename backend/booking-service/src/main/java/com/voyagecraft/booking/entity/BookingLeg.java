package com.voyagecraft.booking.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "booking_legs")
public class BookingLeg {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "booking_id", nullable = false)
    private Booking booking;

    @Column(name = "inventory_id", nullable = false)
    private UUID inventoryId;

    @Column(name = "inventory_type", nullable = false, length = 20)
    private String inventoryType;

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "unit_ids", nullable = false, columnDefinition = "uuid[]")
    private UUID[] unitIds;

    @Column(name = "leg_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal legAmount;

    @Column(name = "lock_id")
    private UUID lockId;

    @Enumerated(EnumType.STRING)
    @Column(name = "leg_status", nullable = false, length = 20)
    private LegStatus legStatus = LegStatus.PENDING;

    public UUID getId() { return id; }
    public Booking getBooking() { return booking; }
    public void setBooking(Booking booking) { this.booking = booking; }
    public UUID getInventoryId() { return inventoryId; }
    public void setInventoryId(UUID inventoryId) { this.inventoryId = inventoryId; }
    public String getInventoryType() { return inventoryType; }
    public void setInventoryType(String inventoryType) { this.inventoryType = inventoryType; }
    public UUID[] getUnitIds() { return unitIds; }
    public void setUnitIds(UUID[] unitIds) { this.unitIds = unitIds; }
    public BigDecimal getLegAmount() { return legAmount; }
    public void setLegAmount(BigDecimal legAmount) { this.legAmount = legAmount; }
    public UUID getLockId() { return lockId; }
    public void setLockId(UUID lockId) { this.lockId = lockId; }
    public LegStatus getLegStatus() { return legStatus; }
    public void setLegStatus(LegStatus legStatus) { this.legStatus = legStatus; }
}