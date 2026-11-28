package com.voyagecraft.pkg.client;

import com.voyagecraft.pkg.dto.PackageDtos.InventorySnapshot;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

import java.util.UUID;

@FeignClient(name = "inventory-service")
public interface InventoryClient {

    @GetMapping("/api/inventory/{id}")
    InventorySnapshot getInventoryById(@PathVariable("id") UUID id);
}