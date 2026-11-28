package com.voyagecraft.booking.repository;

import com.voyagecraft.booking.entity.Booking;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, UUID> {
    List<Booking> findByUserIdOrderByCreatedAtDesc(UUID userId);
    Optional<Booking> findByBookingReferenceIgnoreCase(String bookingReference);

    @Query("""
            select count(b) > 0 from Booking b
            join BookingLeg leg on leg.booking = b
            where b.userId = :userId
              and leg.inventoryId = :inventoryId
              and b.status = com.voyagecraft.booking.entity.BookingStatus.CONFIRMED
            """)
    boolean hasConfirmedBookingForInventory(@Param("userId") UUID userId,
                                           @Param("inventoryId") UUID inventoryId);

    @Query("""
            select b from Booking b
            where b.userId = :userId
               or (:email is not null and lower(b.customerEmail) = lower(:email))
            order by b.createdAt desc
            """)
    List<Booking> findVisibleToCustomer(@Param("userId") UUID userId, @Param("email") String email);
}