package com.voyagecraft.auth.controller;

import com.voyagecraft.auth.entity.AccountStatus;
import com.voyagecraft.auth.entity.Role;
import com.voyagecraft.auth.entity.User;
import com.voyagecraft.auth.repository.UserRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/internal/admins")
public class InternalAdminController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @PersistenceContext
    private EntityManager entityManager;

    public InternalAdminController(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @GetMapping
    public List<User> listAdmins() {
        return userRepository.findAll().stream()
                .filter(u -> u.getRole() == Role.ADMIN)
                .toList();
    }

    @PostMapping("/provision")
    public ResponseEntity<?> provisionAdmin(@RequestBody Map<String, String> req) {
        String email = req.get("email");
        if (email == null || email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Admin email is required");
        }

        // Find existing user (promote Customer -> Admin) or create a new Admin
        User admin = userRepository.findByEmailIgnoreCase(email.trim()).orElseGet(User::new);
        if (admin.getId() != null && admin.getRole() == Role.SUPER_ADMIN) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot modify a SUPER_ADMIN account here");
        }

        String fullName = firstNonBlank(req.get("fullName"), req.get("name"), admin.getFullName(), "VoyageCraft Admin");
        String rawPassword = firstNonBlank(req.get("tempPassword"), req.get("password"), null, null);
        if (admin.getId() == null && (rawPassword == null || rawPassword.length() < 6)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Initial password (min 6 chars) is required");
        }

        admin.setFullName(fullName);
        admin.setEmail(email.trim());
        if (rawPassword != null && !rawPassword.isBlank()) {
            admin.setPasswordHash(passwordEncoder.encode(rawPassword));
        }
        if (req.get("phone") != null && !req.get("phone").isBlank()) {
            admin.setPhone(req.get("phone").trim());
        }
        admin.setEmployeeId(req.get("employeeId"));
        admin.setGovIdType(req.get("govIdType"));
        admin.setGovIdNumber(req.get("govIdNumber"));
        admin.setAddress(req.get("address"));
        admin.setEmergencyContact(req.get("emergencyContact"));
        admin.setJoiningDate(req.get("joiningDate"));
        admin.setAdminNotes(req.get("adminNotes"));

        admin.setRole(Role.ADMIN);
        admin.setStatus(AccountStatus.ACTIVE);
        return ResponseEntity.ok(userRepository.save(admin));
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<?> updateStatus(@PathVariable UUID id, @RequestBody Map<String, String> req) {
        User admin = userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Admin not found"));
        admin.setStatus(AccountStatus.valueOf(req.get("status").toUpperCase()));
        return ResponseEntity.ok(userRepository.save(admin));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<?> removeAdmin(@PathVariable UUID id,
                                         @RequestParam(defaultValue = "demote") String mode) {
        User admin = userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Admin not found"));
        if (admin.getRole() == Role.SUPER_ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Cannot remove a SUPER_ADMIN");
        }
        if ("delete".equalsIgnoreCase(mode)) {
            entityManager.createNativeQuery("DELETE FROM refresh_tokens WHERE user_id = :uid")
                    .setParameter("uid", id)
                    .executeUpdate();
            userRepository.delete(admin);
            return ResponseEntity.ok(Map.of("id", id, "action", "DELETED"));
        }
        admin.setRole(Role.CUSTOMER);
        admin.setEmployeeId(null);
        admin.setGovIdType(null);
        admin.setGovIdNumber(null);
        admin.setAdminNotes("Admin access revoked (offboarded)");
        userRepository.save(admin);
        return ResponseEntity.ok(Map.of("id", id, "action", "DEMOTED_TO_CUSTOMER"));
    }

    private String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) return v.trim();
        }
        return null;
    }
}