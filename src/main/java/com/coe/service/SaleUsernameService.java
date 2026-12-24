package com.coe.service;

import com.coe.entity.SaleUsername;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class SaleUsernameService {

    private final SaleUsername saleUsername;

    public SaleUsernameService(SaleUsername saleUsername) {
        this.saleUsername = saleUsername;
    }

    public Map<String, Object> getInitialDropdownData() {
        List rows = saleUsername.findInitialDropdownRows();
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("rows", rows);
        response.put("count", rows.size());
        return response;
    }

    public List searchUsernameSales(
            Long userId,
            Long productId,
            Long supplierId,
            Long categoryId,
            Long brandId,
            Long locationId,
            String saleDate,
            String status
    ) {
        return saleUsername.searchUsernameSales(
                userId, productId, supplierId, categoryId, brandId, locationId, saleDate, status
        );
    }

    public List getBatchesForUsername(
            Long userId,
            Long productId,
            Long supplierId,
            Long categoryId,
            Long brandId,
            Long locationId,
            String saleDate
    ) {
        if (userId == null || userId <= 0) {
            return List.of();
        }
        return saleUsername.findBatchesForUsername(
                userId, productId, supplierId, categoryId, brandId, locationId, saleDate
        );
    }

    public List getProductsForBatch(String batchId) {
        if (batchId == null || batchId.isBlank()) {
            return List.of();
        }
        return saleUsername.findProductsByBatchId(batchId.trim());
    }
}
