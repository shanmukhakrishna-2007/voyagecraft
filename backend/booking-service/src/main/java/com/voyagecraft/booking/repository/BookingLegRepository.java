package com.voyagecraft.booking.repository;

import com.voyagecraft.booking.entity.BookingLeg;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface BookingLegRepository extends JpaRepository<BookingLeg, UUID> {
    List<BookingLeg> findByBookingId(UUID bookingId);
}