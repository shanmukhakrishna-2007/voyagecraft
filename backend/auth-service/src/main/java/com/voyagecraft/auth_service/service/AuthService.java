package com.voyagecraft.auth_service.service;

import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.voyagecraft.auth_service.dto.AuthResponse;
import com.voyagecraft.auth_service.dto.LoginRequest;
import com.voyagecraft.auth_service.dto.RegisterRequest;
import com.voyagecraft.auth_service.entity.User;
import com.voyagecraft.auth_service.repository.UserRepository;
import com.voyagecraft.auth_service.security.JwtService;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {

        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    // ============================
    // REGISTER
    // ============================

    @Transactional
    public User register(RegisterRequest request) {

        // Check duplicate email
        if (userRepository.existsByEmail(
                request.getEmail().toLowerCase().trim())) {

            throw new RuntimeException(
                    "Email is already registered"
            );
        }

        // Check duplicate phone
        if (userRepository.existsByPhone(
                request.getPhone())) {

            throw new RuntimeException(
                    "Phone number is already registered"
            );
        }

        User user = new User();

        user.setFirstName(
                request.getFirstName()
        );

        user.setLastName(
                request.getLastName()
        );

        user.setEmail(
                request.getEmail()
                        .toLowerCase()
                        .trim()
        );

        // Encrypt password before saving
        user.setPassword(
                passwordEncoder.encode(
                        request.getPassword()
                )
        );

        user.setPhone(
                request.getPhone()
        );

        // Every newly registered user is a customer
        user.setRole("CUSTOMER");

        user.setEnabled(true);

        return userRepository.save(user);
    }

    // ============================
    // LOGIN
    // ============================

    public AuthResponse login(LoginRequest request) {

        String email =
                request.getEmail()
                        .toLowerCase()
                        .trim();

        // Find user
        User user = userRepository
                .findByEmail(email)
                .orElseThrow(() ->
                        new BadCredentialsException(
                                "Invalid email or password"
                        )
                );

        // Verify password
        if (!passwordEncoder.matches(
                request.getPassword(),
                user.getPassword())) {

            throw new BadCredentialsException(
                    "Invalid email or password"
            );
        }

        // Check account status
        if (!user.isEnabled()) {

            throw new BadCredentialsException(
                    "User account is disabled"
            );
        }

        // Generate JWT
        String token =
                jwtService.generateToken(
                        user,
                        user.getId(),
                        user.getRole()
                );

        return new AuthResponse(
                token,
                user.getId(),
                user.getEmail(),
                user.getRole()
        );
    }

    // ============================
    // GET CURRENT USER
    // ============================

    public User getUserByEmail(String email) {

        return userRepository
                .findByEmail(
                        email.toLowerCase().trim()
                )
                .orElseThrow(() ->
                        new RuntimeException(
                                "User not found"
                        )
                );
    }
}