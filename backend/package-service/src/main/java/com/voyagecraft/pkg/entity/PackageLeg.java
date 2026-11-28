package com.voyagecraft.pkg.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "package_legs")
public class PackageLeg {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "package_id", nullable = false)
    private TravelPackage travelPackage;

    @Column(name = "leg_order", nullable = false)
    private int legOrder;

    @Column(name = "inventory_id", nullable = false)
    private UUID inventoryId;

    @Column(name = "inventory_type", nullable = false, length = 20)
    private String inventoryType;

    @Column(name = "leg_title", nullable = false, length = 160)
    private String legTitle;

    @Column(name = "place_name", length = 140)
    private String placeName;

    @Column(name = "place_image_url", columnDefinition = "text")
    private String placeImageUrl;

    @Column(length = 255)
    private String notes;

    public UUID getId() { return id; }
    public TravelPackage getTravelPackage() { return travelPackage; }
    public void setTravelPackage(TravelPackage travelPackage) { this.travelPackage = travelPackage; }
    public int getLegOrder() { return legOrder; }
    public void setLegOrder(int legOrder) { this.legOrder = legOrder; }
    public UUID getInventoryId() { return inventoryId; }
    public void setInventoryId(UUID inventoryId) { this.inventoryId = inventoryId; }
    public String getInventoryType() { return inventoryType; }
    public void setInventoryType(String inventoryType) { this.inventoryType = inventoryType; }
    public String getLegTitle() { return legTitle; }
    public void setLegTitle(String legTitle) { this.legTitle = legTitle; }
    public String getPlaceName() { return placeName; }
    public void setPlaceName(String placeName) { this.placeName = placeName; }
    public String getPlaceImageUrl() { return placeImageUrl; }
    public void setPlaceImageUrl(String placeImageUrl) { this.placeImageUrl = placeImageUrl; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
}