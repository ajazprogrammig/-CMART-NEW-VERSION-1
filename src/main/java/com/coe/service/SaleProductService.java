package com.coe.service;

import com.coe.entity.SaleProduct;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class SaleProductService {

    private final JdbcTemplate jdbcTemplate;

    public SaleProductService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * Single API payload on page load to fill all 8 cascading dropdowns on the client.
     */
    public Map<String, Object> getInitialDropdownData() {
        List rows = SaleProduct.findAllSaleRowsForDropdowns(jdbcTemplate);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("success", true);
        out.put("rows", rows);
        return out;
    }

    public List searchProductSales(
            Long productId,
            Long userId,
            Long supplierId,
            Long categoryId,
            Long brandId,
            Long locationId,
            String saleDate,
            String status
    ) {
        return SaleProduct.searchProductWiseSale(
                jdbcTemplate, productId, userId, supplierId, categoryId, brandId, locationId, saleDate, status
        );
    }

    public List getBatchesForProduct(
            Long productId,
            Long userId,
            Long supplierId,
            Long categoryId,
            Long brandId,
            Long locationId,
            String saleDate
    ) {
        if (productId == null || productId <= 0) {
            return Collections.emptyList();
        }
        return SaleProduct.findBatchesByProductId(
                jdbcTemplate, productId, userId, supplierId, categoryId, brandId, locationId, saleDate
        );
    }

    public List getProductsForBatch(String batchId) {
        if (batchId == null || batchId.isBlank()) {
            return Collections.emptyList();
        }
        return SaleProduct.findProductsByBatchId(jdbcTemplate, batchId);
    }
}
