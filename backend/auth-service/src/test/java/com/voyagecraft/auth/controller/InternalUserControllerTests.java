package com.voyagecraft.auth.controller;

import com.voyagecraft.auth.dto.AuthDtos.CustomerLookupResponse;
import com.voyagecraft.auth.entity.Role;
import com.voyagecraft.auth.entity.User;
import com.voyagecraft.auth.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class InternalUserControllerTests {

    @Mock
    private UserRepository userRepository;

    @Test
    void returnsCustomerProfileWithoutPasswordFields() {
        UUID id = UUID.randomUUID();
        User user = new User();
        user.setId(id);
        user.setFullName("Test Customer");
        user.setEmail("customer@example.com");
        user.setPhone("555-0100");
        user.setRole(Role.CUSTOMER);
        user.setPasswordHash("not-returned");
        when(userRepository.findByEmailIgnoreCase("customer@example.com")).thenReturn(Optional.of(user));

        CustomerLookupResponse response = new InternalUserController(userRepository)
                .findCustomerByEmail(" customer@example.com ");

        assertEquals(id, response.id());
        assertEquals("Test Customer", response.fullName());
        assertEquals("customer@example.com", response.email());
        assertEquals("555-0100", response.phone());
        assertEquals(Role.CUSTOMER, response.role());
    }

    @Test
    void returnsNotFoundForMissingOrNonCustomerAccounts() {
        User admin = new User();
        admin.setRole(Role.ADMIN);
        when(userRepository.findByEmailIgnoreCase("admin@example.com")).thenReturn(Optional.of(admin));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class, () ->
                new InternalUserController(userRepository).findCustomerByEmail("admin@example.com"));

        assertEquals(404, exception.getStatusCode().value());
    }
}
