package com.voyagecraft.booking;

import com.voyagecraft.booking.client.*;
import com.voyagecraft.booking.repository.BookingLegRepository;
import com.voyagecraft.booking.repository.BookingRepository;
import com.voyagecraft.booking.repository.SagaEventRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;

import javax.sql.DataSource;

@SpringBootTest(properties = {
		"spring.autoconfigure.exclude=org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration,org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration,org.springframework.boot.autoconfigure.data.jpa.JpaRepositoriesAutoConfiguration"
})
class BookingServiceApplicationTests {

	@MockBean
	private BookingRepository bookingRepository;

	@MockBean
	private BookingLegRepository bookingLegRepository;

	@MockBean
	private SagaEventRepository sagaEventRepository;

	@MockBean
	private DataSource dataSource;

	@MockBean
	private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

	@MockBean
	private EntityManager entityManager;

	@MockBean
	private EntityManagerFactory entityManagerFactory;

	@MockBean
	private InventoryClient inventoryClient;

	@MockBean
	private PaymentClient paymentClient;

	@MockBean
	private AuthClient authClient;

	@MockBean
	private NotificationClient notificationClient;

	@MockBean
	private PackageClient packageClient;

	@Test
	void contextLoads() {
	}

}
