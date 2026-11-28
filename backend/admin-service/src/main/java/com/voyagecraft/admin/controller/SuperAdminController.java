package com.voyagecraft.admin.controller;

import com.voyagecraft.admin.dto.AdminDtos.*;
import com.voyagecraft.admin.entity.AuditLog;
import com.voyagecraft.admin.entity.PlatformConfig;
import com.voyagecraft.admin.service.AdminGovernanceService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/superadmin")
public class SuperAdminController {

    private final AdminGovernanceService service;

    public SuperAdminController(AdminGovernanceService service) {
        this.service = service;
    }

    @GetMapping("/admins")
    public List<AdminUserView> listAdmins() {
        return service.listAdmins();
    }

    @PostMapping("/admins")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminUserView createAdmin(@RequestHeader("X-User-Id") UUID superAdminId,
                                     @RequestHeader(value = "X-User-Email", required = false) String email,
                                     @Valid @RequestBody CreateAdminRequest request) {
        return service.provisionAdmin(superAdminId, email, request);
    }

    @RequestMapping(value = "/admins/{id}/status", method = {RequestMethod.PATCH, RequestMethod.PUT})
    public AdminUserView updateStatus(@PathVariable UUID id,
                                      @RequestParam(required = false) String status,
                                      @RequestBody(required = false) Map<String, String> body,
                                      @RequestHeader("X-User-Id") UUID superAdminId,
                                      @RequestHeader(value = "X-User-Email", required = false) String email) {
        String resolvedStatus = status != null ? status : (body != null ? body.get("status") : "ACTIVE");
        return service.updateAdminStatus(superAdminId, email, id, resolvedStatus);
    }

    @GetMapping("/audit-logs")
    public List<AuditLog> auditLogs() {
        return service.getAuditLogs();
    }

    @GetMapping("/cluster-health")
    public List<ServiceHealthView> clusterHealth() {
        return service.getClusterHealth();
    }

    @GetMapping("/configs")
    public List<PlatformConfig> listConfigs() {
        return service.listConfigs();
    }

    @PutMapping("/configs")
    public PlatformConfig upsertConfig(
            @RequestHeader("X-User-Id") UUID superAdminId,
            @RequestHeader(value = "X-User-Email", required = false) String email,
            @Valid @RequestBody UpdateConfigRequest request) {
        return service.upsertConfig(superAdminId, email, request);
    }

    @PostMapping("/broadcast")
    @ResponseStatus(HttpStatus.CREATED)
    public Object broadcast(@RequestHeader("X-User-Id") UUID superAdminId,
                            @RequestHeader(value = "X-User-Email", required = false) String email,
                            @Valid @RequestBody BroadcastRequest request) {
        return service.broadcastAnnouncement(superAdminId, email, request);
    }
    @DeleteMapping("/admins/{id}")
    public Map<String, Object> removeAdmin(@PathVariable UUID id,
                                           @RequestParam(defaultValue = "demote") String mode,
                                           @RequestParam(required = false) String reason,
                                           @RequestHeader("X-User-Id") UUID superAdminId,
                                           @RequestHeader(value = "X-User-Email", required = false) String email) {
        return service.removeAdmin(superAdminId, email, id, mode, reason);
    }
}