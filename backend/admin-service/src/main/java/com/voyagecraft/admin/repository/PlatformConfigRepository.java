package com.voyagecraft.admin.repository;

import com.voyagecraft.admin.entity.PlatformConfig;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlatformConfigRepository extends JpaRepository<PlatformConfig, String> {
}