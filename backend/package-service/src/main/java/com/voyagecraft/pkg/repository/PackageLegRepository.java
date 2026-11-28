package com.voyagecraft.pkg.repository;

import com.voyagecraft.pkg.entity.PackageLeg;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface PackageLegRepository extends JpaRepository<PackageLeg, UUID> {
    List<PackageLeg> findByTravelPackageIdOrderByLegOrderAsc(UUID packageId);
}