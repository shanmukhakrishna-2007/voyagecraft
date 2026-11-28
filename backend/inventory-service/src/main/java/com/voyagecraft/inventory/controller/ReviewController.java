package com.voyagecraft.inventory.controller;

import com.voyagecraft.inventory.entity.Review;
import com.voyagecraft.inventory.client.BookingReviewClient;
import com.voyagecraft.inventory.repository.ReviewRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/inventory")
public class ReviewController {

    private final ReviewRepository reviewRepo;
    private final BookingReviewClient bookingReviewClient;

    public ReviewController(ReviewRepository reviewRepo, BookingReviewClient bookingReviewClient) {
        this.reviewRepo = reviewRepo;
        this.bookingReviewClient = bookingReviewClient;
    }

    public record CreateReviewRequest(
            @Min(1) @Max(5) int rating,
            @NotBlank String comment,
            String userName
    ) {}

    @GetMapping("/{id}/reviews")
    public Map<String, Object> getReviews(@PathVariable UUID id) {
        List<Review> list = reviewRepo.findByInventoryIdAndApprovedTrueAndVerifiedTrueOrderByCreatedAtDesc(id);
        double avg = list.stream().mapToInt(Review::getRating).average().orElse(0.0);
        return Map.of(
                "averageRating", Math.round(avg * 10.0) / 10.0,
                "totalReviews", list.size(),
                "reviews", list
        );
    }

    @GetMapping("/admin/reviews")
    public List<Review> getAdminReviews(@RequestHeader(value = "X-User-Role", required = false) String role) {
        if (!"ADMIN".equals(role) && !"SUPER_ADMIN".equals(role)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin role required");
        }
        return reviewRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(Review::isVerified)
                .toList();
    }

    @PostMapping("/{id}/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    public Review addReview(@PathVariable UUID id,
                            @RequestHeader("X-User-Id") UUID userId,
                            @RequestHeader(value = "X-User-Email", required = false) String email,
                            @Valid @RequestBody CreateReviewRequest req) {
        if (!bookingReviewClient.isEligible(userId, id)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only customers with a confirmed booking can review this item");
        }
        Review r = new Review();
        r.setInventoryId(id);
        r.setUserId(userId);
        r.setUserName(req.userName() != null && !req.userName().isBlank()
                ? req.userName()
                : (email != null ? email.split("@")[0] : "Verified Traveler"));
        r.setRating(req.rating());
        r.setComment(req.comment());
        r.setVerified(true);
        return reviewRepo.save(r);
    }

    @PatchMapping("/reviews/{reviewId}/moderate")
    public Review moderate(@PathVariable UUID reviewId,
                           @RequestHeader("X-User-Role") String role,
                           @RequestParam boolean approved) {
        if (!("ADMIN".equals(role) || "SUPER_ADMIN".equals(role))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin role required");
        }
        Review r = reviewRepo.findById(reviewId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found"));
        r.setApproved(approved);
        return reviewRepo.save(r);
    }
}