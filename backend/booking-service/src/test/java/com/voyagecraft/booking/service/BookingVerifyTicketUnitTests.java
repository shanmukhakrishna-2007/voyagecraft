package com.voyagecraft.booking.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.voyagecraft.booking.client.*;
import com.voyagecraft.booking.dto.BookingDtos.VerifyTicketRequest;
import com.voyagecraft.booking.dto.BookingDtos.VerifyTicketResponse;
import com.voyagecraft.booking.entity.Booking;
import com.voyagecraft.booking.entity.BookingStatus;
import com.voyagecraft.booking.entity.BookingType;
import com.voyagecraft.booking.repository.BookingLegRepository;
import com.voyagecraft.booking.repository.BookingRepository;
import com.voyagecraft.booking.repository.SagaEventRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BookingVerifyTicketUnitTests {

    @Mock
    private BookingRepository bookingRepo;

    @Mock
    private BookingLegRepository legRepo;

    @Mock
    private SagaEventRepository sagaRepo;

    @Mock
    private InventoryClient inventoryClient;

    @Mock
    private PackageClient packageClient;

    @Mock
    private PaymentClient paymentClient;

    @Mock
    private AuthClient authClient;

    @Mock
    private NotificationClient notificationClient;

    @Mock
    private BookingSseService sseService;

    @Spy
    private ObjectMapper objectMapper = new ObjectMapper();

    @InjectMocks
    private BookingSagaService sagaService;

    private Booking sampleBooking;
    private final String samplePnr = "VC-2026-TEST99";
    private final UUID sampleBookingId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        sampleBooking = new Booking();
        sampleBooking.setBookingReference(samplePnr);
        sampleBooking.setBookingType(BookingType.DIRECT_INVENTORY);
        sampleBooking.setStatus(BookingStatus.CONFIRMED);
        sampleBooking.setCustomerName("Aarav Sharma");
        sampleBooking.setSelectedSeatsJson("[{\"unitLabel\":\"1A\"},{\"unitLabel\":\"1F\"}]");
        sampleBooking.setSeatPreferencesJson("{\"passengers\":[{\"name\":\"Aarav Sharma\"},{\"name\":\"Priya Sharma\"}]}");
    }

    @Test
    void verifyTicketReturnsInvalidWhenBookingNotFound() {
        when(bookingRepo.findByBookingReferenceIgnoreCase("UNKNOWN-PNR")).thenReturn(Optional.empty());

        VerifyTicketResponse res = sagaService.verifyTicket(new VerifyTicketRequest("UNKNOWN-PNR", null, null), "gate@voyagecraft.io");

        assertThat(res.valid()).isFalse();
        assertThat(res.verdict()).isEqualTo("INVALID");
        assertThat(res.message()).contains("Ticket not found");
    }

    @Test
    void verifyTicketReturnsCancelledWhenStatusIsCancelled() {
        sampleBooking.setStatus(BookingStatus.CANCELLED);
        when(bookingRepo.findByBookingReferenceIgnoreCase(samplePnr)).thenReturn(Optional.of(sampleBooking));
        when(legRepo.findByBookingId(sampleBooking.getId())).thenReturn(List.of());

        VerifyTicketResponse res = sagaService.verifyTicket(new VerifyTicketRequest(samplePnr, null, null), "gate@voyagecraft.io");

        assertThat(res.valid()).isFalse();
        assertThat(res.verdict()).isEqualTo("CANCELLED");
        assertThat(res.message()).contains("cancelled");
        verify(bookingRepo, never()).save(any());
    }

    @Test
    void verifyTicketSuccessfullyValidatesAndChecksIn() {
        when(bookingRepo.findByBookingReferenceIgnoreCase(samplePnr)).thenReturn(Optional.of(sampleBooking));
        when(legRepo.findByBookingId(sampleBooking.getId())).thenReturn(List.of());
        when(bookingRepo.save(any(Booking.class))).thenAnswer(i -> i.getArgument(0));

        VerifyTicketResponse res = sagaService.verifyTicket(new VerifyTicketRequest(samplePnr, null, null), "gate@voyagecraft.io");

        assertThat(res.valid()).isTrue();
        assertThat(res.verdict()).isEqualTo("VALID");
        assertThat(res.message()).isEqualTo("VALID BOARDING PASS");
        assertThat(res.pnr()).isEqualTo(samplePnr);
        assertThat(res.passengerNames()).contains("Aarav Sharma", "Priya Sharma");
        assertThat(res.seats()).contains("1A", "1F");
        assertThat(res.checkedInAt()).isNotNull();
        assertThat(res.checkedInBy()).isEqualTo("gate@voyagecraft.io");
        verify(bookingRepo).save(sampleBooking);
    }

    @Test
    void verifyTicketReturnsAlreadyUsedWhenAlreadyCheckedIn() {
        OffsetDateTime initialScan = OffsetDateTime.now().minusMinutes(5);
        sampleBooking.setCheckedInAt(initialScan);
        sampleBooking.setCheckedInBy("agent1@voyagecraft.io");

        when(bookingRepo.findByBookingReferenceIgnoreCase(samplePnr)).thenReturn(Optional.of(sampleBooking));
        when(legRepo.findByBookingId(sampleBooking.getId())).thenReturn(List.of());

        VerifyTicketResponse res = sagaService.verifyTicket(new VerifyTicketRequest(samplePnr, null, null), "gate2@voyagecraft.io");

        assertThat(res.valid()).isFalse();
        assertThat(res.verdict()).isEqualTo("ALREADY_USED");
        assertThat(res.message()).contains("already scanned");
        assertThat(res.checkedInAt()).isEqualTo(initialScan);
        assertThat(res.checkedInBy()).isEqualTo("agent1@voyagecraft.io");
        verify(bookingRepo, never()).save(any());
    }

    @Test
    void verifyTicketParsesRawQrJsonStringPayload() {
        when(bookingRepo.findByBookingReferenceIgnoreCase(samplePnr)).thenReturn(Optional.of(sampleBooking));
        when(legRepo.findByBookingId(sampleBooking.getId())).thenReturn(List.of());
        when(bookingRepo.save(any(Booking.class))).thenAnswer(i -> i.getArgument(0));

        String qrJson = "{\"pnr\":\"" + samplePnr + "\",\"bookingId\":\"" + sampleBookingId + "\",\"seats\":\"1A,1F\"}";
        VerifyTicketResponse res = sagaService.verifyTicket(new VerifyTicketRequest(null, null, qrJson), "scanner@voyagecraft.io");

        assertThat(res.valid()).isTrue();
        assertThat(res.verdict()).isEqualTo("VALID");
        assertThat(res.pnr()).isEqualTo(samplePnr);
    }
}
