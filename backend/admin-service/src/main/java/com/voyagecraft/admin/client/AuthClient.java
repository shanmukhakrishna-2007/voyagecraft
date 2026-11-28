package com.voyagecraft.admin.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@FeignClient(name = "auth-service")
public interface AuthClient {

    @GetMapping("/internal/admins")
    List<Object> listAdmins();

    @PostMapping("/internal/admins/provision")
    Object provisionAdmin(@RequestBody Map<String, String> payload);

    @PutMapping("/internal/admins/{id}/status")
    Object updateAdminStatus(@PathVariable("id") UUID id, @RequestBody Map<String, String> payload);

    @DeleteMapping("/internal/admins/{id}")
    Map<String, Object> removeAdmin(@PathVariable("id") UUID id, @RequestParam("mode") String mode);
}