package com.voyagecraft.booking_service.service;

import com.voyagecraft.booking_service.dto.PackageResponse;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PackageClient {

    private final RestClient restClient;

    public PackageClient(RestClient.Builder builder) {
        this.restClient = builder
                .baseUrl("http://localhost:8082")
                .build();
    }

    public PackageResponse getPackage(Long packageId) {
        try {
            return restClient.get()
                    .uri("/api/packages/{id}", packageId)
                    .retrieve()
                    .body(PackageResponse.class);
        } catch (RestClientResponseException exception) {
            if (exception.getStatusCode().value() == HttpStatus.NOT_FOUND.value()) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Package not found", exception);
            }

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Package Service returned an error", exception);
        } catch (ResourceAccessException exception) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Package Service is unavailable", exception);
        }
    }
}