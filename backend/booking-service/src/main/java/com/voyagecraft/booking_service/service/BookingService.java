package com.voyagecraft.booking_service.service;

import com.voyagecraft.booking_service.dto.BookingRequest;
import com.voyagecraft.booking_service.dto.PackageResponse;
import com.voyagecraft.booking_service.entity.Booking;
import com.voyagecraft.booking_service.repository.BookingRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class BookingService {

    private final BookingRepository repository;
    private final PackageClient packageClient;

    public BookingService(
            BookingRepository repository,
            PackageClient packageClient) {
        this.repository = repository;
        this.packageClient = packageClient;
    }

    @Transactional
    public Booking createBooking(BookingRequest request, Long userId) {

        PackageResponse travelPackage =
                packageClient.getPackage(request.getPackageId());

        if (travelPackage == null) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "Package not found");
        }

        if (!"ACTIVE".equalsIgnoreCase(travelPackage.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Package is not active");
        }

        if (travelPackage.getAvailableSlots() == null) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Package availability is unavailable");
        }

        if (request.getNumberOfPeople()
                > travelPackage.getAvailableSlots()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Not enough available slots");
        }

        if (travelPackage.getPrice() == null) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Package price is unavailable");
        }

        Booking booking = new Booking();

        booking.setUserId(userId);
        booking.setPackageId(request.getPackageId());
        booking.setNumberOfPeople(request.getNumberOfPeople());

        BigDecimal totalAmount = travelPackage.getPrice().multiply(
                BigDecimal.valueOf(request.getNumberOfPeople())
        );

        booking.setTotalAmount(totalAmount);
        booking.setStatus("PENDING");
        booking.setBookingDate(LocalDateTime.now());

        return repository.save(booking);
    }

    public List<Booking> getAllBookings() {
        return repository.findAll();
    }

    public Booking getBookingById(Long id) {

        return repository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Booking not found with id: " + id));
    }

    public List<Booking> getBookingsByUser(Long userId) {
        return repository.findByUserId(userId);
    }

    public Booking cancelBooking(Long id, Long userId) {

        Booking booking = getBookingById(id);

        verifyOwnership(booking, userId);

        if ("CANCELLED".equalsIgnoreCase(booking.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Booking is already cancelled");
        }

        booking.setStatus("CANCELLED");

        return repository.save(booking);
    }

    public void verifyOwnership(Booking booking, Long userId) {
        if (!booking.getUserId().equals(userId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not allowed to access this booking");
        }
    }
}