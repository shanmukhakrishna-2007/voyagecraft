package com.voyagecraft.admin.repository;

import com.voyagecraft.admin.entity.SupportTicket;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SupportTicketRepository extends JpaRepository<SupportTicket, UUID> {
    List<SupportTicket> findAllByOrderByCreatedAtDesc();
    List<SupportTicket> findAllByUserIdOrderByCreatedAtDesc(UUID userId);
}