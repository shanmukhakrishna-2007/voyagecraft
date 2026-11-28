package com.voyagecraft.auth.repository;

import com.voyagecraft.auth.entity.SavedTraveler;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SavedTravelerRepository extends JpaRepository<SavedTraveler, UUID> {
    List<SavedTraveler> findByUserIdOrderByCreatedAtDesc(UUID userId);
    Optional<SavedTraveler> findByIdAndUserId(UUID id, UUID userId);
}
