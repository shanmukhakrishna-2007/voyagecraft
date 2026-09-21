package com.package_service.repository;

import com.package_service.entity.TravelPackage;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TravelPackageRepository
        extends JpaRepository<TravelPackage, Long> {
}