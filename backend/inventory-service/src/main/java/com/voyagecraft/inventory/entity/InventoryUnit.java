package com.voyagecraft.inventory.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "inventory_units")
public class InventoryUnit {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "inventory_id", nullable = false)
    private InventoryItem inventoryItem;

    @Column(name = "unit_label", nullable = false, length = 60)
    private String unitLabel;

    @Column(name = "unit_tier", nullable = false, length = 40)
    private String unitTier;

    @Column(name = "price_multiplier", nullable = false, precision = 4, scale = 2)
    private BigDecimal priceMultiplier = BigDecimal.ONE;

    @Column(length = 40)
    private String deck;

    @Column(name = "row_number")
    private Integer rowNumber;

    @Column(name = "col_letter", length = 10)
    private String colLetter;

    @Column(name = "row_span", nullable = false, columnDefinition = "integer default 1")
    private Integer rowSpan = 1;

    @Column(name = "is_exit_row", nullable = false, columnDefinition = "boolean default false")
    private boolean exitRow = false;

    @Column(name = "seat_type", length = 40)
    private String seatType;

    @Column(name = "coach_class", length = 40)
    private String coachClass;

    @Column(name = "coach_code", length = 16)
    private String coachCode;

    @Column(name = "bay_number")
    private Integer bayNumber;

    @Column(name = "extra_fee", nullable = false, precision = 10, scale = 2, columnDefinition = "numeric(10,2) default 0")
    private BigDecimal extraFee = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "gender_restriction", length = 20)
    private GenderRestriction genderRestriction = GenderRestriction.NONE;

    @Enumerated(EnumType.STRING)
    @Column(name = "occupant_gender", length = 20)
    private OccupantGender occupantGender;

    @Column(name = "adjacent_unit_label", length = 140)
    private String adjacentUnitLabel;

    @Column(name = "locked_until")
    private OffsetDateTime lockedUntil;

    @Column(name = "lock_reference", length = 64)
    private String lockReference;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private UnitStatus status = UnitStatus.AVAILABLE;

    @Version
    @Column(nullable = false)
    private Long version = 0L;

    public UUID getId() { return id; }
    public InventoryItem getInventoryItem() { return inventoryItem; }
    public void setInventoryItem(InventoryItem inventoryItem) { this.inventoryItem = inventoryItem; }
    public String getUnitLabel() { return unitLabel; }
    public void setUnitLabel(String unitLabel) { this.unitLabel = unitLabel; }
    public String getUnitTier() { return unitTier; }
    public void setUnitTier(String unitTier) { this.unitTier = unitTier; }
    public BigDecimal getPriceMultiplier() { return priceMultiplier; }
    public void setPriceMultiplier(BigDecimal priceMultiplier) { this.priceMultiplier = priceMultiplier; }
    public String getDeck() { return deck; }
    public void setDeck(String deck) { this.deck = deck; }
    public Integer getRowNumber() { return rowNumber; }
    public void setRowNumber(Integer rowNumber) { this.rowNumber = rowNumber; }
    public String getColLetter() { return colLetter; }
    public void setColLetter(String colLetter) { this.colLetter = colLetter; }
    public Integer getRowSpan() { return rowSpan == null ? 1 : rowSpan; }
    public void setRowSpan(Integer rowSpan) { this.rowSpan = rowSpan != null ? rowSpan : 1; }
    public boolean isExitRow() { return exitRow; }
    public void setExitRow(boolean exitRow) { this.exitRow = exitRow; }
    public String getSeatType() { return seatType; }
    public void setSeatType(String seatType) { this.seatType = seatType; }
    public String getCoachClass() { return coachClass; }
    public void setCoachClass(String coachClass) { this.coachClass = coachClass; }
    public String getCoachCode() { return coachCode; }
    public void setCoachCode(String coachCode) { this.coachCode = coachCode; }
    public Integer getBayNumber() { return bayNumber; }
    public void setBayNumber(Integer bayNumber) { this.bayNumber = bayNumber; }
    public BigDecimal getExtraFee() { return extraFee; }
    public void setExtraFee(BigDecimal extraFee) { this.extraFee = extraFee != null ? extraFee : BigDecimal.ZERO; }
    public GenderRestriction getGenderRestriction() { return genderRestriction; }
    public void setGenderRestriction(GenderRestriction genderRestriction) {
        this.genderRestriction = genderRestriction != null ? genderRestriction : GenderRestriction.NONE;
    }
    public OccupantGender getOccupantGender() { return occupantGender; }
    public void setOccupantGender(OccupantGender occupantGender) { this.occupantGender = occupantGender; }
    public String getAdjacentUnitLabel() { return adjacentUnitLabel; }
    public void setAdjacentUnitLabel(String adjacentUnitLabel) { this.adjacentUnitLabel = adjacentUnitLabel; }
    public OffsetDateTime getLockedUntil() { return lockedUntil; }
    public void setLockedUntil(OffsetDateTime lockedUntil) { this.lockedUntil = lockedUntil; }
    public String getLockReference() { return lockReference; }
    public void setLockReference(String lockReference) { this.lockReference = lockReference; }
    public UnitStatus getStatus() { return status; }
    public void setStatus(UnitStatus status) { this.status = status; }
    public Long getVersion() { return version; }
}