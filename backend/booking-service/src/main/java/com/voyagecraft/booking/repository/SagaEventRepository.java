package com.voyagecraft.booking.repository;

import com.voyagecraft.booking.entity.SagaEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SagaEventRepository extends JpaRepository<SagaEvent, UUID> {
    List<SagaEvent> findByBookingIdOrderByCreatedAtAsc(UUID bookingId);
}