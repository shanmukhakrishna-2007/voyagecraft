package com.voyagecraft.admin_service.repository;

import com.voyagecraft.admin_service.model.Admin;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AdminRepository extends JpaRepository<Admin, Long> {

    Optional<Admin> findByUserId(Long userId);

    Optional<Admin> findByEmail(String email);
}