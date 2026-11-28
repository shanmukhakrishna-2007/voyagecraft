package com.voyagecraft.admin.repository;

import com.voyagecraft.admin.entity.PromoCode;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.UUID;

public interface PromoCodeRepository extends JpaRepository<PromoCode, UUID> {
    boolean existsByCodeIgnoreCase(String code);
    java.util.Optional<PromoCode> findByCodeIgnoreCase(String code);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PromoCode p where upper(p.code) = upper(:code)")
    java.util.Optional<PromoCode> findByCodeIgnoreCaseForUpdate(@Param("code") String code);
}