package com.voyagecraft.inventory.repository;

import com.voyagecraft.inventory.entity.Review;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ReviewRepository extends JpaRepository<Review, UUID> {
    List<Review> findByInventoryIdAndApprovedTrueOrderByCreatedAtDesc(UUID inventoryId);
    List<Review> findByInventoryIdAndApprovedTrueAndVerifiedTrueOrderByCreatedAtDesc(UUID inventoryId);
    List<Review> findAllByOrderByCreatedAtDesc();
}