package com.voyagecraft.pkg.repository;

import com.voyagecraft.pkg.entity.SeasonalCampaign;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SeasonalCampaignRepository extends JpaRepository<SeasonalCampaign, UUID> {
    List<SeasonalCampaign> findByActiveTrue();
}