package com.voyagecraft.notification.repository;

import com.voyagecraft.notification.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface NotificationRepository extends JpaRepository<Notification, UUID> {
    @Query("""
            select n from Notification n
            where n.userId = :userId
               or (:email is not null and lower(n.recipientEmail) = lower(:email))
               or (n.userId is null and n.recipientEmail is null)
            order by n.createdAt desc
            """)
    List<Notification> findVisibleToUser(@Param("userId") UUID userId, @Param("email") String email);
}