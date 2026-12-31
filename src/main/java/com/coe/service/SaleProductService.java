package com.coe.service;

import com.coe.entity.SaleProduct;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import jakarta.servlet.http.HttpServletRequest;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import static com.coe.util.Common.*;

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
        return reportPayload(SaleProduct.findAllSaleRowsForDropdowns(jdbcTemplate));
    }

    public Map<String, Object> searchProductSales(HttpServletRequest request) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "productId", "userId", "supplierId",
                "categoryId", "brandId", "locationId",
                "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter."+missing);
        }

        String productIds = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productIds == null) return infoPayload("Invalid or missing filter: Product");

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: User");

        String supplierIds = sanitizeDigitsCsvOrNull(request.getParameter("supplierId"));
        if (supplierIds == null) return infoPayload("Invalid or missing filter: Supplier");

        String categoryIds = sanitizeDigitsCsvOrNull(request.getParameter("categoryId"));
        if (categoryIds == null) return infoPayload("Invalid or missing filter: Category");

        String brandIds = sanitizeDigitsCsvOrNull(request.getParameter("brandId"));
        if (brandIds == null) return infoPayload("Invalid or missing filter: Brand");

        String locationIds = sanitizeDigitsCsvOrNull(request.getParameter("locationId"));
        if (locationIds == null) return infoPayload("Invalid or missing filter: Location");

        String status = sanitizeStatusCsvOrNull(request.getParameter("status").trim());
        if (status == null) return infoPayload("Invalid or missing filter: Status");

        String startDate = sanitizeDateOrEpochOrNull(request.getParameter("start_date").trim());
        if (startDate == null) return infoPayload("Invalid or missing filter: Start date (YYYY-MM-DD)");

        String endDate = sanitizeDateOrEpochOrNull(request.getParameter("end_date").trim());
        if (endDate == null) return infoPayload("Invalid or missing filter: End date (YYYY-MM-DD)");

        return SaleProduct.searchProductWiseSale(
                jdbcTemplate, productIds, userIds, supplierIds, categoryIds,
                brandIds, locationIds, startDate, endDate, status
        );
    }


    public Map<String, Object> getBatchesForProduct(HttpServletRequest request, String productId) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "userId", "supplierId",
                "categoryId", "brandId", "locationId",
                "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter."+missing);
        }

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: User");

        String supplierIds = sanitizeDigitsCsvOrNull(request.getParameter("supplierId"));
        if (supplierIds == null) return infoPayload("Invalid or missing filter: Supplier");

        String categoryIds = sanitizeDigitsCsvOrNull(request.getParameter("categoryId"));
        if (categoryIds == null) return infoPayload("Invalid or missing filter: Category");

        String brandIds = sanitizeDigitsCsvOrNull(request.getParameter("brandId"));
        if (brandIds == null) return infoPayload("Invalid or missing filter: Brand");

        String locationIds = sanitizeDigitsCsvOrNull(request.getParameter("locationId"));
        if (locationIds == null) return infoPayload("Invalid or missing filter: Location");

        String status = sanitizeStatusCsvOrNull(request.getParameter("status").trim());
        if (status == null) return infoPayload("Invalid or missing filter: Status");

        String startDate = sanitizeDateOrEpochOrNull(request.getParameter("start_date").trim());
        if (startDate == null) return infoPayload("Invalid or missing filter: Start date (YYYY-MM-DD)");

        String endDate = sanitizeDateOrEpochOrNull(request.getParameter("end_date").trim());
        if (endDate == null) return infoPayload("Invalid or missing filter: End date (YYYY-MM-DD)");


        if (productId == null || productId.length() <= 0) {
            return infoPayload("Invalid product");
        }
        return SaleProduct.findBatchesByProductId(
                jdbcTemplate, productId, userIds, supplierIds, categoryIds, brandIds,
                locationIds, startDate, endDate, status);
    }

    public Map<String, Object> getQrcodeForBatchAndProduct(HttpServletRequest request, String batchId) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "userId", "productId", "supplierId",
                "categoryId", "brandId", "locationId",
                "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter."+missing);
        }

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: User");

        String productId = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productId == null) return infoPayload("Invalid or missing filter: Product");

        String supplierIds = sanitizeDigitsCsvOrNull(request.getParameter("supplierId"));
        if (supplierIds == null) return infoPayload("Invalid or missing filter: Supplier");

        String categoryIds = sanitizeDigitsCsvOrNull(request.getParameter("categoryId"));
        if (categoryIds == null) return infoPayload("Invalid or missing filter: Category");

        String brandIds = sanitizeDigitsCsvOrNull(request.getParameter("brandId"));
        if (brandIds == null) return infoPayload("Invalid or missing filter: Brand");

        String locationIds = sanitizeDigitsCsvOrNull(request.getParameter("locationId"));
        if (locationIds == null) return infoPayload("Invalid or missing filter: Location");

        String status = sanitizeStatusCsvOrNull(request.getParameter("status").trim());
        if (status == null) return infoPayload("Invalid or missing filter: Status");

        String startDate = sanitizeDateOrEpochOrNull(request.getParameter("start_date").trim());
        if (startDate == null) return infoPayload("Invalid or missing filter: Start date (YYYY-MM-DD)");

        String endDate = sanitizeDateOrEpochOrNull(request.getParameter("end_date").trim());
        if (endDate == null) return infoPayload("Invalid or missing filter: End date (YYYY-MM-DD)");

        if (batchId == null || batchId.isBlank()) {
            return infoPayload("Invalid batch Id");
        }

        printLog("batchId: "+batchId+ " productId: "+productId+ " userIds: "+userIds+ " supplierIds: "+supplierIds+ " categoryIds "+categoryIds
                +" brandIds: "+brandIds+ " locationIds: "+locationIds+ " startDate:"+startDate+ " endDate "+endDate+ " status "+status);

        return SaleProduct.findQrcodeForBatchAndProduct(jdbcTemplate, batchId, productId, userIds, supplierIds, categoryIds,
                brandIds, locationIds, startDate, endDate, status);
    }

    public Map<String, Object> getBillsForProduct(HttpServletRequest request, String productId) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "userId", "supplierId",
                "categoryId", "brandId", "locationId",
                "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter."+missing);
        }

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: User");

        String supplierIds = sanitizeDigitsCsvOrNull(request.getParameter("supplierId"));
        if (supplierIds == null) return infoPayload("Invalid or missing filter: Supplier");

        String categoryIds = sanitizeDigitsCsvOrNull(request.getParameter("categoryId"));
        if (categoryIds == null) return infoPayload("Invalid or missing filter: Category");

        String brandIds = sanitizeDigitsCsvOrNull(request.getParameter("brandId"));
        if (brandIds == null) return infoPayload("Invalid or missing filter: Brand");

        String locationIds = sanitizeDigitsCsvOrNull(request.getParameter("locationId"));
        if (locationIds == null) return infoPayload("Invalid or missing filter: Location");

        String status = sanitizeStatusCsvOrNull(request.getParameter("status").trim());
        if (status == null) return infoPayload("Invalid or missing filter: Status");

        String startDate = sanitizeDateOrEpochOrNull(request.getParameter("start_date").trim());
        if (startDate == null) return infoPayload("Invalid or missing filter: Start date (YYYY-MM-DD)");

        String endDate = sanitizeDateOrEpochOrNull(request.getParameter("end_date").trim());
        if (endDate == null) return infoPayload("Invalid or missing filter: End date (YYYY-MM-DD)");


        if (productId == null || productId.length() <= 0) {
            return infoPayload("Invalid product");
        }
        return SaleProduct.findProductsBill(
                jdbcTemplate, productId, userIds, supplierIds, categoryIds, brandIds,
                locationIds, startDate, endDate, status);
    }

}
