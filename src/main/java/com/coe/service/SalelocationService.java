package com.coe.service;

import com.coe.entity.Salelocation;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class SalelocationService {

    private final Salelocation salelocation;

    public SalelocationService(Salelocation salelocation) {
        this.salelocation = salelocation;
    }

    public Map<String, Object> getInitialDropdownData() {
        List rows = salelocation.findInitialDropdownRows();
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("rows", rows);
        response.put("count", rows.size());
        return response;
    }

    public List searchLocationSales(
            Long locationId,
            Long productId,
            Long userId,
            Long supplierId,
            Long categoryId,
            Long brandId,
            String saleDate,
            String status
    ) {
        return salelocation.searchLocationSales(
                locationId, productId, userId, supplierId, categoryId, brandId, saleDate, status
        );
    }

    public List getBatchesForLocation(
            Long locationId,
            Long productId,
            Long userId,
            Long supplierId,
            Long categoryId,
            Long brandId,
            String saleDate
    ) {
        if (locationId == null || locationId <= 0) {
            return List.of();
        }
        return salelocation.findBatchesForLocation(
                locationId, productId, userId, supplierId, categoryId, brandId, saleDate
        );
    }

    public List getProductsForBatch(String batchId) {
        if (batchId == null || batchId.isBlank()) {
            return List.of();
        }
        return salelocation.findProductsByBatchId(batchId.trim());
    }
}
