package com.voyagecraft.pkg.repository;

import com.voyagecraft.pkg.entity.PackageStatus;
import com.voyagecraft.pkg.entity.TravelPackage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface TravelPackageRepository extends JpaRepository<TravelPackage, UUID> {
    List<TravelPackage> findByStatusNot(PackageStatus status);
    List<TravelPackage> findByDestinationContainingIgnoreCaseAndStatusNot(String destination, PackageStatus status);
    boolean existsBySlug(String slug);
}