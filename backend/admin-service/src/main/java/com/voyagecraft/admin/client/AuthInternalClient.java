package com.voyagecraft.admin.client;

import com.voyagecraft.admin.dto.AdminDtos.AdminUserView;
import com.voyagecraft.admin.dto.AdminDtos.CreateAdminRequest;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@FeignClient(name = "auth-service", contextId = "authInternalClient")
public interface AuthInternalClient {

    @PostMapping("/internal/admins/provision")
    AdminUserView createAdmin(@RequestBody CreateAdminRequest request);

    @GetMapping("/internal/admins")
    List<AdminUserView> listAdmins();

    @PutMapping("/internal/admins/{id}/status")
    AdminUserView updateAdminStatus(@PathVariable("id") UUID id, @RequestBody Map<String, String> payload);

    @DeleteMapping("/internal/admins/{id}")
    Map<String, Object> removeAdmin(@PathVariable("id") UUID id, @RequestParam("mode") String mode);
}