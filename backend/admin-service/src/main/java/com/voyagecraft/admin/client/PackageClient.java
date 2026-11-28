package com.voyagecraft.admin.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;

import java.util.List;

@FeignClient(name = "package-service")
public interface PackageClient {

    @GetMapping("/api/packages")
    List<Object> listAllPackages();
}