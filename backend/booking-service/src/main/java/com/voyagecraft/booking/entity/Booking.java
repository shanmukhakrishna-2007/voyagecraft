package com.voyagecraft.booking.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "bookings")
public class Booking {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "booking_reference", nullable = false, unique = true, length = 40)
    private String bookingReference;

    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "customer_name", length = 120)
    private String customerName;

    @Column(name = "customer_email", length = 180)
    private String customerEmail;

    @Column(name = "customer_phone", length = 30)
    private String customerPhone;

    @Column(name = "booked_by_role", length = 20)
    private String bookedByRole;

    @Column(name = "booked_by_admin_id")
    private UUID bookedByAdminId;

    @Column(name = "booked_by_admin_email", length = 180)
    private String bookedByAdminEmail;

    @Column(name = "support_note", columnDefinition = "text")
    private String supportNote;

    @Column(name = "selected_seats_json", columnDefinition = "text")
    private String selectedSeatsJson;

    @Column(name = "seat_preferences_json", columnDefinition = "text")
    private String seatPreferencesJson;

    @Column(name = "itinerary_group_id")
    private UUID itineraryGroupId;

    @Enumerated(EnumType.STRING)
    @Column(name = "trip_type", nullable = false, length = 20, columnDefinition = "varchar(20) default 'ONE_WAY'")
    private TripType tripType = TripType.ONE_WAY;

    @Enumerated(EnumType.STRING)
    @Column(name = "booking_type", nullable = false, length = 30)
    private BookingType bookingType;

    @Column(name = "package_id")
    private UUID packageId;

    @Column(name = "travelers_count", nullable = false)
    private int travelersCount;

    @Column(name = "total_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal totalAmount;

    @Column(name = "paid_amount", precision = 10, scale = 2)
    private BigDecimal paidAmount;

    @Column(nullable = false, length = 3)
    private String currency = "INR";

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private BookingStatus status = BookingStatus.PENDING;

    @Column(name = "lock_expires_at")
    private OffsetDateTime lockExpiresAt;

    @Column(name = "cancellation_fee", precision = 10, scale = 2)
    private BigDecimal cancellationFee;

    @Column(name = "refund_amount", precision = 10, scale = 2)
    private BigDecimal refundAmount;

    @Column(name = "checked_in_at")
    private OffsetDateTime checkedInAt;

    @Column(name = "checked_in_by", length = 180)
    private String checkedInBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public String getBookingReference() { return bookingReference; }
    public void setBookingReference(String bookingReference) { this.bookingReference = bookingReference; }
    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public String getCustomerName() { return customerName; }
    public void setCustomerName(String customerName) { this.customerName = customerName; }
    public String getCustomerEmail() { return customerEmail; }
    public void setCustomerEmail(String customerEmail) { this.customerEmail = customerEmail; }
    public String getCustomerPhone() { return customerPhone; }
    public void setCustomerPhone(String customerPhone) { this.customerPhone = customerPhone; }
    public String getBookedByRole() { return bookedByRole; }
    public void setBookedByRole(String bookedByRole) { this.bookedByRole = bookedByRole; }
    public UUID getBookedByAdminId() { return bookedByAdminId; }
    public void setBookedByAdminId(UUID bookedByAdminId) { this.bookedByAdminId = bookedByAdminId; }
    public String getBookedByAdminEmail() { return bookedByAdminEmail; }
    public void setBookedByAdminEmail(String bookedByAdminEmail) { this.bookedByAdminEmail = bookedByAdminEmail; }
    public String getSupportNote() { return supportNote; }
    public void setSupportNote(String supportNote) { this.supportNote = supportNote; }
    public String getSelectedSeatsJson() { return selectedSeatsJson; }
    public void setSelectedSeatsJson(String selectedSeatsJson) { this.selectedSeatsJson = selectedSeatsJson; }
    public String getSeatPreferencesJson() { return seatPreferencesJson; }
    public void setSeatPreferencesJson(String seatPreferencesJson) { this.seatPreferencesJson = seatPreferencesJson; }
    public UUID getItineraryGroupId() { return itineraryGroupId; }
    public void setItineraryGroupId(UUID itineraryGroupId) { this.itineraryGroupId = itineraryGroupId; }
    public TripType getTripType() { return tripType; }
    public void setTripType(TripType tripType) { this.tripType = tripType != null ? tripType : TripType.ONE_WAY; }
    public BookingType getBookingType() { return bookingType; }
    public void setBookingType(BookingType bookingType) { this.bookingType = bookingType; }
    public UUID getPackageId() { return packageId; }
    public void setPackageId(UUID packageId) { this.packageId = packageId; }
    public int getTravelersCount() { return travelersCount; }
    public void setTravelersCount(int travelersCount) { this.travelersCount = travelersCount; }
    public BigDecimal getTotalAmount() { return totalAmount; }
    public void setTotalAmount(BigDecimal totalAmount) { this.totalAmount = totalAmount; }
    public BigDecimal getPaidAmount() { return paidAmount; }
    public void setPaidAmount(BigDecimal paidAmount) { this.paidAmount = paidAmount; }
    public String getCurrency() { return currency; }
    public BookingStatus getStatus() { return status; }
    public void setStatus(BookingStatus status) { this.status = status; }
    public OffsetDateTime getLockExpiresAt() { return lockExpiresAt; }
    public void setLockExpiresAt(OffsetDateTime lockExpiresAt) { this.lockExpiresAt = lockExpiresAt; }
    public BigDecimal getCancellationFee() { return cancellationFee; }
    public void setCancellationFee(BigDecimal cancellationFee) { this.cancellationFee = cancellationFee; }
    public BigDecimal getRefundAmount() { return refundAmount; }
    public void setRefundAmount(BigDecimal refundAmount) { this.refundAmount = refundAmount; }
    public OffsetDateTime getCheckedInAt() { return checkedInAt; }
    public void setCheckedInAt(OffsetDateTime checkedInAt) { this.checkedInAt = checkedInAt; }
    public String getCheckedInBy() { return checkedInBy; }
    public void setCheckedInBy(String checkedInBy) { this.checkedInBy = checkedInBy; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}