package com.package_service.service;

import com.package_service.dto.PackageRequest;
import com.package_service.entity.TravelPackage;
import com.package_service.repository.TravelPackageRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class TravelPackageService {

    private final TravelPackageRepository repository;

    public TravelPackageService(TravelPackageRepository repository) {
        this.repository = repository;
    }

    public TravelPackage create(PackageRequest request) {
        TravelPackage p = new TravelPackage();
        map(request, p);
        return repository.save(p);
    }

    public List<TravelPackage> getAll() {
        return repository.findAll();
    }

    public TravelPackage getById(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Package not found"));
    }

    public TravelPackage update(Long id, PackageRequest request) {
        TravelPackage p = getById(id);
        map(request, p);
        return repository.save(p);
    }

    public void delete(Long id) {
        repository.delete(getById(id));
    }

    private void map(PackageRequest r, TravelPackage p) {
        p.setName(r.getName());
        p.setDestination(r.getDestination());
        p.setDescription(r.getDescription());
        p.setPrice(r.getPrice());
        p.setDurationDays(r.getDurationDays());
        p.setAvailableSlots(r.getAvailableSlots());
        p.setImageUrl(r.getImageUrl());
        p.setStatus(r.getStatus());
    }
}