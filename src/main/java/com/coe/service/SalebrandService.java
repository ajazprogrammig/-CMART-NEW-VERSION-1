package com.coe.service;

import com.coe.entity.Salebrand;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class SalebrandService {

    private final Salebrand salebrand;

    public SalebrandService(Salebrand salebrand) {
        this.salebrand = salebrand;
    }

    public Map<String, Object> getInitialDropdownData() {
        List rows = salebrand.findInitialDropdownRows();
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("rows", rows);
        response.put("count", rows.size());
        return response;
    }

    public List searchBrandSales(
            Long brandId,
            Long productId,
            Long supplierId,
            Long userId,
            Long categoryId,
            Long locationId,
            String saleDate,
            String status
    ) {
        return salebrand.searchBrandSales(
                brandId, productId, supplierId, userId, categoryId, locationId, saleDate, status
        );
    }

    public List getBatchesForBrand(
            Long brandId,
            Long productId,
            Long supplierId,
            Long userId,
            Long categoryId,
            Long locationId,
            String saleDate
    ) {
        if (brandId == null || brandId <= 0) {
            return List.of();
        }
        return salebrand.findBatchesForBrand(
                brandId, productId, supplierId, userId, categoryId, locationId, saleDate
        );
    }

    public List getProductsForBatch(String batchId) {
        if (batchId == null || batchId.isBlank()) {
            return List.of();
        }
        return salebrand.findProductsByBatchId(batchId.trim());
    }
}
