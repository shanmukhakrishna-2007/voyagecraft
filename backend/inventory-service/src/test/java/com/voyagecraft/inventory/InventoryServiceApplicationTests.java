package com.voyagecraft.inventory;

import com.voyagecraft.inventory.repository.InventoryItemRepository;
import com.voyagecraft.inventory.repository.InventoryUnitRepository;
import com.voyagecraft.inventory.repository.ReviewRepository;
import com.voyagecraft.inventory.repository.SeatLockRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;

import javax.sql.DataSource;

@SpringBootTest(properties = {
		"spring.autoconfigure.exclude=org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration,org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration,org.springframework.boot.autoconfigure.data.jpa.JpaRepositoriesAutoConfiguration"
})
class InventoryServiceApplicationTests {

	@MockBean
	private InventoryItemRepository itemRepository;

	@MockBean
	private InventoryUnitRepository unitRepository;

	@MockBean
	private SeatLockRepository lockRepository;

	@MockBean
	private ReviewRepository reviewRepository;

	@MockBean
	private DataSource dataSource;

	@MockBean
	private EntityManager entityManager;

	@MockBean
	private EntityManagerFactory entityManagerFactory;

	@Test
	void contextLoads() {
	}

}
