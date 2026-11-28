package com.voyagecraft.auth.config;

import com.voyagecraft.auth.entity.AccountStatus;
import com.voyagecraft.auth.entity.Role;
import com.voyagecraft.auth.entity.User;
import com.voyagecraft.auth.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class SuperAdminSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public SuperAdminSeeder(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        User superAdmin = userRepository.findByEmailIgnoreCase("superadmin@voyagecraft.io")
                .orElseGet(User::new);

        superAdmin.setFullName("Root SuperAdmin");
        superAdmin.setEmail("superadmin@voyagecraft.io");
        superAdmin.setPasswordHash(passwordEncoder.encode("Voyage@123"));
        superAdmin.setRole(Role.SUPER_ADMIN);
        superAdmin.setStatus(AccountStatus.ACTIVE);
        userRepository.save(superAdmin);
    }
}