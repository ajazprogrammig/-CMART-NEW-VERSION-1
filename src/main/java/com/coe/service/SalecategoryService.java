package com.coe.service;

import com.coe.entity.Salecategory;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

import static com.coe.util.Common.*;

@Service
public class SalecategoryService {

    private final Salecategory salecategory;
    private final JdbcTemplate jdbcTemplate;

    public SalecategoryService(Salecategory salecategory, JdbcTemplate jdbcTemplate) {
        this.salecategory = salecategory;
        this.jdbcTemplate = jdbcTemplate;
    }

    public Map<String, Object> getInitialDropdownData() {
        return reportPayload(salecategory.findAllSaleRowsForDropdownTree());
    }

    public Map<String, Object> searchCategorySales(HttpServletRequest request) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "categoryId", "productId", "supplierId",
                "userId", "brandId", "locationId",
                "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter." + missing);
        }

        String categoryIds = sanitizeDigitsCsvOrNull(request.getParameter("categoryId"));
        if (categoryIds == null) return infoPayload("Invalid or missing filter: Category");

        String productIds = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productIds == null) return infoPayload("Invalid or missing filter: Product");

        String supplierIds = sanitizeDigitsCsvOrNull(request.getParameter("supplierId"));
        if (supplierIds == null) return infoPayload("Invalid or missing filter: Supplier");

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: Username");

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

        return Salecategory.searchCategoryWiseSale(
                jdbcTemplate, categoryIds, productIds, supplierIds, userIds,
                brandIds, locationIds, startDate, endDate, status
        );
    }

    public Map<String, Object> getBatchesForCategory(HttpServletRequest request, String categoryId) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "productId", "supplierId", "userId",
                "brandId", "locationId", "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter." + missing);
        }

        String safeCategoryIds = sanitizeDigitsCsvOrNull(categoryId);
        if (safeCategoryIds == null) return infoPayload("Invalid category");

        String productIds = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productIds == null) return infoPayload("Invalid or missing filter: Product");

        String supplierIds = sanitizeDigitsCsvOrNull(request.getParameter("supplierId"));
        if (supplierIds == null) return infoPayload("Invalid or missing filter: Supplier");

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: Username");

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

        return Salecategory.findBatchesByCategoryId(
                jdbcTemplate, safeCategoryIds, productIds, supplierIds, userIds,
                brandIds, locationIds, startDate, endDate, status
        );
    }

    public Map<String, Object> getQrcodeForBatchAndCategory(HttpServletRequest request, String batchId) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "categoryId", "productId", "supplierId",
                "userId", "brandId", "locationId",
                "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter." + missing);
        }

        String categoryIds = sanitizeDigitsCsvOrNull(request.getParameter("categoryId"));
        if (categoryIds == null) return infoPayload("Invalid or missing filter: Category");

        String productIds = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productIds == null) return infoPayload("Invalid or missing filter: Product");

        String supplierIds = sanitizeDigitsCsvOrNull(request.getParameter("supplierId"));
        if (supplierIds == null) return infoPayload("Invalid or missing filter: Supplier");

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: Username");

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

        printLog("batchId: " + batchId + " categoryId: " + categoryIds + " productId: " + productIds
                + " supplierIds: " + supplierIds + " userIds: " + userIds
                + " brandIds: " + brandIds + " locationIds: " + locationIds
                + " startDate:" + startDate + " endDate " + endDate + " status " + status);

        return Salecategory.findQrcodeForBatchAndCategory(
                jdbcTemplate, batchId.trim(), categoryIds, productIds, supplierIds,
                userIds, brandIds, locationIds, startDate, endDate, status
        );
    }

    public Map<String, Object> getBillsForCategory(HttpServletRequest request, String categoryId) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "productId", "supplierId", "userId",
                "brandId", "locationId", "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter." + missing);
        }

        String safeCategoryIds = sanitizeDigitsCsvOrNull(categoryId);
        if (safeCategoryIds == null) return infoPayload("Invalid category");

        String productIds = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productIds == null) return infoPayload("Invalid or missing filter: Product");

        String supplierIds = sanitizeDigitsCsvOrNull(request.getParameter("supplierId"));
        if (supplierIds == null) return infoPayload("Invalid or missing filter: Supplier");

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: Username");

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

        return Salecategory.findCategoryBills(
                jdbcTemplate, safeCategoryIds, productIds, supplierIds, userIds,
                brandIds, locationIds, startDate, endDate, status
        );
    }
}
