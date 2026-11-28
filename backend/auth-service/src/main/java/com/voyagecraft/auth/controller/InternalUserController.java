package com.voyagecraft.auth.controller;

import com.voyagecraft.auth.dto.AuthDtos.CustomerLookupResponse;
import com.voyagecraft.auth.entity.Role;
import com.voyagecraft.auth.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/internal/users")
public class InternalUserController {

    private final UserRepository userRepository;

    public InternalUserController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping("/by-email")
    public CustomerLookupResponse findCustomerByEmail(@RequestParam String email) {
        if (email == null || email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "email is required");
        }
        return userRepository.findByEmailIgnoreCase(email.trim())
                .filter(user -> user.getRole() == Role.CUSTOMER)
                .map(user -> new CustomerLookupResponse(
                        user.getId(), user.getFullName(), user.getEmail(), user.getPhone(), user.getRole()
                ))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found"));
    }
}
