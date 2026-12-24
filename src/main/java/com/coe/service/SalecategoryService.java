package com.coe.service;

import com.coe.entity.Salecategory;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class SalecategoryService {

    private final Salecategory salecategory;

    public SalecategoryService(Salecategory salecategory) {
        this.salecategory = salecategory;
    }

    public Map<String, Object> getInitialDropdownData() {
        List rows = salecategory.findInitialDropdownRows();
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("rows", rows);
        response.put("count", rows.size());
        return response;
    }

    public List searchCategorySales(
            Long categoryId,
            Long productId,
            Long supplierId,
            Long userId,
            Long brandId,
            Long locationId,
            String saleDate,
            String status
    ) {
        return salecategory.searchCategorySales(
                categoryId, productId, supplierId, userId, brandId, locationId, saleDate, status
        );
    }

    public List getBatchesForCategory(
            Long categoryId,
            Long productId,
            Long supplierId,
            Long userId,
            Long brandId,
            Long locationId,
            String saleDate
    ) {
        if (categoryId == null || categoryId <= 0) {
            return List.of();
        }
        return salecategory.findBatchesForCategory(
                categoryId, productId, supplierId, userId, brandId, locationId, saleDate
        );
    }

    public List getProductsForBatch(String batchId) {
        if (batchId == null || batchId.isBlank()) {
            return List.of();
        }
        return salecategory.findProductsByBatchId(batchId.trim());
    }
}
