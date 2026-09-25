package com.voyagecraft.admin_service.service;

import com.voyagecraft.admin_service.model.Admin;
import com.voyagecraft.admin_service.repository.AdminRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class AdminService {

    private final AdminRepository adminRepository;

    public AdminService(AdminRepository adminRepository) {
        this.adminRepository = adminRepository;
    }

    public Admin createAdmin(Admin admin) {
        admin.setRole("ADMIN");
        admin.setActive(true);
        return adminRepository.save(admin);
    }

    public List<Admin> getAllAdmins() {
        return adminRepository.findAll();
    }

    public Admin getAdminById(Long id) {
        return adminRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Admin not found with id: " + id));
    }

    public Admin getAdminByUserId(Long userId) {
        return adminRepository.findByUserId(userId)
                .orElseThrow(() ->
                        new RuntimeException("Admin not found for userId: " + userId));
    }

    public Admin updateAdmin(Long id, Admin updatedAdmin) {
        Admin existing = getAdminById(id);

        existing.setName(updatedAdmin.getName());
        existing.setEmail(updatedAdmin.getEmail());
        existing.setActive(updatedAdmin.isActive());

        return adminRepository.save(existing);
    }

    public void deleteAdmin(Long id) {
        Admin admin = getAdminById(id);
        adminRepository.delete(admin);
    }
}