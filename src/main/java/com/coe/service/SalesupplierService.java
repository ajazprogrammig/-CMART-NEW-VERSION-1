package com.coe.service;

import com.coe.entity.Salesupplier;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class SalesupplierService {

    private final Salesupplier salesupplier;

    public SalesupplierService(Salesupplier salesupplier) {
        this.salesupplier = salesupplier;
    }

    public Map<String, Object> getInitialDropdownData() {
        List rows = salesupplier.findInitialDropdownRows();
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("rows", rows);
        response.put("count", rows.size());
        return response;
    }

    public List searchSupplierSales(
            Long supplierId,
            Long productId,
            Long userId,
            Long categoryId,
            Long brandId,
            Long locationId,
            String saleDate,
            String status
    ) {
        return salesupplier.searchSupplierSales(
                supplierId, productId, userId, categoryId, brandId, locationId, saleDate, status
        );
    }

    public List getBatchesForSupplier(
            Long supplierId,
            Long productId,
            Long userId,
            Long categoryId,
            Long brandId,
            Long locationId,
            String saleDate
    ) {
        if (supplierId == null || supplierId <= 0) {
            return List.of();
        }
        return salesupplier.findBatchesForSupplier(
                supplierId, productId, userId, categoryId, brandId, locationId, saleDate
        );
    }

    public List getProductsForBatch(String batchId) {
        if (batchId == null || batchId.isBlank()) {
            return List.of();
        }
        return salesupplier.findProductsByBatchId(batchId.trim());
    }
}
