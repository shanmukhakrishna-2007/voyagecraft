package com.voyagecraft.inventory.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(name = "inventory_items")
public class InventoryItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(name = "inventory_type", nullable = false, length = 20)
    private InventoryType inventoryType;

    @Column(nullable = false, length = 180)
    private String title;

    @Column(name = "operator_name", nullable = false, length = 120)
    private String operatorName;

    @Column(length = 100)
    private String origin;

    @Column(nullable = false, length = 100)
    private String destination;

    @Column(name = "departure_time")
    private OffsetDateTime departureTime;

    @Column(name = "arrival_time")
    private OffsetDateTime arrivalTime;

    @Column(name = "base_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal basePrice;

    @Column(name = "total_units", nullable = false)
    private int totalUnits;

    @Column(name = "available_units", nullable = false)
    private int availableUnits;

    @Version
    @Column(nullable = false)
    private Long version = 0L;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "mode_details", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> modeDetails = new HashMap<>();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private InventoryStatus status = InventoryStatus.ACTIVE;

    @Column(name = "operational_status", length = 30)
    private String operationalStatus = "ON_TIME";

    @Column(name = "delay_minutes")
    private Integer delayMinutes;

    @Column(name = "advisory_note", columnDefinition = "text")
    private String advisoryNote;

    @Column(name = "metadata_json", columnDefinition = "text")
    private String metadataJson;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public InventoryType getInventoryType() { return inventoryType; }
    public void setInventoryType(InventoryType inventoryType) { this.inventoryType = inventoryType; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getOperatorName() { return operatorName; }
    public void setOperatorName(String operatorName) { this.operatorName = operatorName; }
    public String getOrigin() { return origin; }
    public void setOrigin(String origin) { this.origin = origin; }
    public String getDestination() { return destination; }
    public void setDestination(String destination) { this.destination = destination; }
    public OffsetDateTime getDepartureTime() { return departureTime; }
    public void setDepartureTime(OffsetDateTime departureTime) { this.departureTime = departureTime; }
    public OffsetDateTime getArrivalTime() { return arrivalTime; }
    public void setArrivalTime(OffsetDateTime arrivalTime) { this.arrivalTime = arrivalTime; }
    public BigDecimal getBasePrice() { return basePrice; }
    public void setBasePrice(BigDecimal basePrice) { this.basePrice = basePrice; }
    public int getTotalUnits() { return totalUnits; }
    public void setTotalUnits(int totalUnits) { this.totalUnits = totalUnits; }
    public int getAvailableUnits() { return availableUnits; }
    public void setAvailableUnits(int availableUnits) { this.availableUnits = availableUnits; }
    public Long getVersion() { return version; }
    public Map<String, Object> getModeDetails() { return modeDetails; }
    public void setModeDetails(Map<String, Object> modeDetails) { this.modeDetails = modeDetails; }
    public InventoryStatus getStatus() { return status; }
    public void setStatus(InventoryStatus status) { this.status = status; }
    public String getOperationalStatus() { return operationalStatus != null ? operationalStatus : "ON_TIME"; }
    public void setOperationalStatus(String operationalStatus) { this.operationalStatus = operationalStatus; }
    public Integer getDelayMinutes() { return delayMinutes; }
    public void setDelayMinutes(Integer delayMinutes) { this.delayMinutes = delayMinutes; }
    public String getAdvisoryNote() { return advisoryNote; }
    public void setAdvisoryNote(String advisoryNote) { this.advisoryNote = advisoryNote; }
    public String getMetadataJson() { return metadataJson; }
    public void setMetadataJson(String metadataJson) { this.metadataJson = metadataJson; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}