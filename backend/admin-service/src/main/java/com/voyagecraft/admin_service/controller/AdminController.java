package com.voyagecraft.admin_service.controller;

import com.voyagecraft.admin_service.model.Admin;
import com.voyagecraft.admin_service.service.AdminService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/health")
    public String health() {
        return "VoyageCraft Admin Service is running";
    }

    @PostMapping
    public ResponseEntity<Admin> createAdmin(@RequestBody Admin admin) {
        return ResponseEntity.ok(adminService.createAdmin(admin));
    }

    @GetMapping
    public ResponseEntity<List<Admin>> getAllAdmins() {
        return ResponseEntity.ok(adminService.getAllAdmins());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Admin> getAdminById(@PathVariable Long id) {
        return ResponseEntity.ok(adminService.getAdminById(id));
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<Admin> getAdminByUserId(
            @PathVariable Long userId) {

        return ResponseEntity.ok(
                adminService.getAdminByUserId(userId)
        );
    }

    @PutMapping("/{id}")
    public ResponseEntity<Admin> updateAdmin(
            @PathVariable Long id,
            @RequestBody Admin admin) {

        return ResponseEntity.ok(
                adminService.updateAdmin(id, admin)
        );
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<String> deleteAdmin(
            @PathVariable Long id) {

        adminService.deleteAdmin(id);

        return ResponseEntity.ok("Admin deleted successfully");
    }
}