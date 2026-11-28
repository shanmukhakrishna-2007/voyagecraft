package com.voyagecraft.admin.service;

import com.voyagecraft.admin.client.*;
import com.voyagecraft.admin.dto.AdminDtos.*;
import com.voyagecraft.admin.entity.*;
import com.voyagecraft.admin.repository.*;
import org.springframework.cloud.client.discovery.DiscoveryClient;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class AdminGovernanceService {

    private final PromoCodeRepository promoRepo;
    private final SupportTicketRepository ticketRepo;
    private final AuditLogRepository auditRepo;
    private final PlatformConfigRepository configRepo;
    private final AuthInternalClient authClient;
    private final InventoryClient inventoryClient;
    private final PackageClient packageClient;
    private final BookingInternalClient bookingClient;
    private final NotificationClient notificationClient;
    private final DiscoveryClient discoveryClient;

    public AdminGovernanceService(PromoCodeRepository promoRepo,
                                  SupportTicketRepository ticketRepo,
                                  AuditLogRepository auditRepo,
                                  PlatformConfigRepository configRepo,
                                  AuthInternalClient authClient,
                                  InventoryClient inventoryClient,
                                  PackageClient packageClient,
                                  BookingInternalClient bookingClient,
                                  NotificationClient notificationClient,
                                  DiscoveryClient discoveryClient) {
        this.promoRepo = promoRepo;
        this.ticketRepo = ticketRepo;
        this.auditRepo = auditRepo;
        this.configRepo = configRepo;
        this.authClient = authClient;
        this.inventoryClient = inventoryClient;
        this.packageClient = packageClient;
        this.bookingClient = bookingClient;
        this.notificationClient = notificationClient;
        this.discoveryClient = discoveryClient;
    }

    public OpsDashboardSummary getOpsDashboard() {
        List<Object> inventory = inventoryClient.listAllInventory();
        List<Object> packages = packageClient.listAllPackages();
        List<Object> bookings = bookingClient.listAllBookings();

        List<Object> lowCap = inventory.stream()
                .filter(item -> {
                    if (item instanceof Map<?, ?> map) {
                        Object avail = map.get("availableUnits");
                        return avail instanceof Number n && n.intValue() <= 2;
                    }
                    return false;
                })
                .toList();

        return new OpsDashboardSummary(
                inventory.size(),
                lowCap.size(),
                packages.size(),
                bookings.size(),
                bookings.stream().limit(10).toList(),
                lowCap
        );
    }

    public List<PromoCode> listPromos() {
        return promoRepo.findAll();
    }

    @Transactional
    public PromoCode createPromo(UUID actorId, String email, String role, CreatePromoRequest req) {
        if (promoRepo.existsByCodeIgnoreCase(req.code())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Promo code already exists");
        }
        PromoCode promo = new PromoCode();
        promo.setCode(req.code().toUpperCase());
        promo.setDiscountPct(req.discountPct());
        promo.setMaxDiscountAmount(req.maxDiscountAmount());
        promo.setValidUntil(req.validUntil());
        promo.setUsageLimit(req.usageLimit() > 0 ? req.usageLimit() : 100);
        promo.setCreatedByAdminId(actorId);
        promo = promoRepo.save(promo);

        logAudit(actorId, email, role, "CREATE_PROMO_" + promo.getCode(), "admin-service", promo.getId().toString());
        return promo;
    }

    @Transactional
    public PromoCode togglePromo(UUID promoId, UUID actorId, String email, String role) {
        PromoCode promo = promoRepo.findById(promoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Promo not found"));
        promo.setActive(!promo.isActive());
        promo = promoRepo.save(promo);
        logAudit(actorId, email, role, (promo.isActive() ? "ACTIVATE_PROMO_" : "DEACTIVATE_PROMO_") + promo.getCode(), "admin-service", promo.getId().toString());
        return promo;
    }

    public List<SupportTicket> listTickets() {
        return ticketRepo.findAllByOrderByCreatedAtDesc();
    }

    @Transactional
    public SupportTicket resolveTicket(UUID ticketId, UUID actorId, String email, String role, ResolveTicketRequest req) {
        SupportTicket ticket = ticketRepo.findById(ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ticket not found"));
        ticket.setStatus(req.status());
        ticket.setResolutionNotes(req.resolutionNotes());
        ticket.setAssignedAdminId(actorId);
        ticket = ticketRepo.save(ticket);

        logAudit(actorId, email, role, "UPDATE_TICKET_" + req.status(), "admin-service", ticketId.toString());
        return ticket;
    }

    public List<AdminUserView> listAdmins() {
        return authClient.listAdmins();
    }

    @Transactional
    public AdminUserView provisionAdmin(UUID superAdminId, String email, CreateAdminRequest req) {
        AdminUserView created = authClient.createAdmin(req);
        logAudit(superAdminId, email, "SUPER_ADMIN", "PROVISION_ADMIN", "auth-service", created.id().toString());
        return created;
    }

    @Transactional
    public AdminUserView updateAdminStatus(UUID superAdminId, String email, UUID targetAdminId, String status) {
        AdminUserView updated = authClient.updateAdminStatus(targetAdminId, Map.of("status", status));
        logAudit(superAdminId, email, "SUPER_ADMIN", "ADMIN_STATUS_" + status, "auth-service", targetAdminId.toString());
        return updated;
    }

    @Transactional
    public Map<String, Object> removeAdmin(UUID superAdminId, String email, UUID targetAdminId, String mode, String reason) {
        String safeMode = "delete".equalsIgnoreCase(mode) ? "delete" : "demote";
        Map<String, Object> res = authClient.removeAdmin(targetAdminId, safeMode);
        String action = "delete".equals(safeMode) ? "DELETE_ADMIN" : "REVOKE_ADMIN_TO_CUSTOMER";
        String target = reason != null && !reason.isBlank() ? targetAdminId + " (" + reason + ")" : targetAdminId.toString();
        logAudit(superAdminId, email, "SUPER_ADMIN", action, "auth-service", target);
        return res;
    }

    public List<AuditLog> getAuditLogs() {
        return auditRepo.findTop100ByOrderByCreatedAtDesc();
    }

    public List<ServiceHealthView> getClusterHealth() {
        return discoveryClient.getServices().stream()
                .map(name -> {
                    int count = discoveryClient.getInstances(name).size();
                    return new ServiceHealthView(name, count, count > 0 ? "UP" : "DOWN");
                })
                .toList();
    }

    public List<PlatformConfig> listConfigs() {
        return configRepo.findAll();
    }

    @Transactional
    public PlatformConfig upsertConfig(UUID superAdminId, String email, UpdateConfigRequest req) {
        String key = req.configKey().toUpperCase();
        PlatformConfig cfg = configRepo.findById(key).orElseGet(PlatformConfig::new);
        cfg.setConfigKey(key);
        cfg.setConfigValue(req.configValue());
        cfg.setDescription(req.description() != null && !req.description().isBlank()
                ? req.description()
                : "Platform configuration");
        cfg.setUpdatedBy(superAdminId);
        cfg.setUpdatedAt(OffsetDateTime.now());
        cfg = configRepo.save(cfg);

        logAudit(superAdminId, email, "SUPER_ADMIN", "UPDATE_CONFIG_" + cfg.getConfigKey(), "admin-service", cfg.getConfigKey());
        return cfg;
    }

    @Transactional
    public Object broadcastAnnouncement(UUID superAdminId, String email, BroadcastRequest req) {
        Object res = notificationClient.sendBroadcast(
                new BroadcastRequest(null, "BROADCAST", req.title(), req.message())
        );
        logAudit(superAdminId, email, "SUPER_ADMIN", "PLATFORM_BROADCAST", "notification-service", req.title());
        return res;
    }

    private void logAudit(UUID actorId, String email, String role, String action, String service, String targetId) {
        AuditLog log = new AuditLog();
        log.setActorId(actorId);
        log.setActorEmail(email != null ? email : "system@voyagecraft.io");
        log.setActorRole(role);
        log.setAction(action);
        log.setTargetService(service);
        log.setTargetId(targetId);
        auditRepo.save(log);
    }

}