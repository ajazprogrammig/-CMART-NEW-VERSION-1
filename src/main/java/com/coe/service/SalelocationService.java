package com.coe.service;

import com.coe.entity.Salelocation;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

import static com.coe.util.Common.*;

@Service
public class SalelocationService {

    private final Salelocation salelocation;
    private final JdbcTemplate jdbcTemplate;

    public SalelocationService(Salelocation salelocation, JdbcTemplate jdbcTemplate) {
        this.salelocation = salelocation;
        this.jdbcTemplate = jdbcTemplate;
    }

    public Map<String, Object> getInitialDropdownData() {
        return reportPayload(salelocation.findAllSaleRowsForDropdownTree());
    }

    public Map<String, Object> searchLocationSales(HttpServletRequest request) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "locationId", "productId", "supplierId",
                "userId", "categoryId", "brandId",
                "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter." + missing);
        }

        String locationIds = sanitizeDigitsCsvOrNull(request.getParameter("locationId"));
        if (locationIds == null) return infoPayload("Invalid or missing filter: Location");

        String productIds = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productIds == null) return infoPayload("Invalid or missing filter: Product");

        String supplierIds = sanitizeDigitsCsvOrNull(request.getParameter("supplierId"));
        if (supplierIds == null) return infoPayload("Invalid or missing filter: Supplier");

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: Username");

        String categoryIds = sanitizeDigitsCsvOrNull(request.getParameter("categoryId"));
        if (categoryIds == null) return infoPayload("Invalid or missing filter: Category");

        String brandIds = sanitizeDigitsCsvOrNull(request.getParameter("brandId"));
        if (brandIds == null) return infoPayload("Invalid or missing filter: Brand");

        String status = sanitizeStatusCsvOrNull(request.getParameter("status").trim());
        if (status == null) return infoPayload("Invalid or missing filter: Status");

        String startDate = sanitizeDateOrEpochOrNull(request.getParameter("start_date").trim());
        if (startDate == null) return infoPayload("Invalid or missing filter: Start date (YYYY-MM-DD)");

        String endDate = sanitizeDateOrEpochOrNull(request.getParameter("end_date").trim());
        if (endDate == null) return infoPayload("Invalid or missing filter: End date (YYYY-MM-DD)");

        return Salelocation.searchLocationWiseSale(
                jdbcTemplate, locationIds, productIds, supplierIds, userIds,
                categoryIds, brandIds, startDate, endDate, status
        );
    }

    public Map<String, Object> getBatchesForLocation(HttpServletRequest request, String locationId) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "productId", "supplierId", "userId",
                "categoryId", "brandId", "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter." + missing);
        }

        String safeLocationIds = sanitizeDigitsCsvOrNull(locationId);
        if (safeLocationIds == null) return infoPayload("Invalid location");

        String productIds = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productIds == null) return infoPayload("Invalid or missing filter: Product");

        String supplierIds = sanitizeDigitsCsvOrNull(request.getParameter("supplierId"));
        if (supplierIds == null) return infoPayload("Invalid or missing filter: Supplier");

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: Username");

        String categoryIds = sanitizeDigitsCsvOrNull(request.getParameter("categoryId"));
        if (categoryIds == null) return infoPayload("Invalid or missing filter: Category");

        String brandIds = sanitizeDigitsCsvOrNull(request.getParameter("brandId"));
        if (brandIds == null) return infoPayload("Invalid or missing filter: Brand");

        String status = sanitizeStatusCsvOrNull(request.getParameter("status").trim());
        if (status == null) return infoPayload("Invalid or missing filter: Status");

        String startDate = sanitizeDateOrEpochOrNull(request.getParameter("start_date").trim());
        if (startDate == null) return infoPayload("Invalid or missing filter: Start date (YYYY-MM-DD)");

        String endDate = sanitizeDateOrEpochOrNull(request.getParameter("end_date").trim());
        if (endDate == null) return infoPayload("Invalid or missing filter: End date (YYYY-MM-DD)");

        return Salelocation.findBatchesByLocationId(
                jdbcTemplate, safeLocationIds, productIds, supplierIds, userIds,
                categoryIds, brandIds, startDate, endDate, status
        );
    }

    public Map<String, Object> getQrcodeForBatchAndLocation(HttpServletRequest request, String batchId) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "locationId", "productId", "supplierId",
                "userId", "categoryId", "brandId",
                "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter." + missing);
        }

        String locationIds = sanitizeDigitsCsvOrNull(request.getParameter("locationId"));
        if (locationIds == null) return infoPayload("Invalid or missing filter: Location");

        String productIds = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productIds == null) return infoPayload("Invalid or missing filter: Product");

        String supplierIds = sanitizeDigitsCsvOrNull(request.getParameter("supplierId"));
        if (supplierIds == null) return infoPayload("Invalid or missing filter: Supplier");

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: Username");

        String categoryIds = sanitizeDigitsCsvOrNull(request.getParameter("categoryId"));
        if (categoryIds == null) return infoPayload("Invalid or missing filter: Category");

        String brandIds = sanitizeDigitsCsvOrNull(request.getParameter("brandId"));
        if (brandIds == null) return infoPayload("Invalid or missing filter: Brand");

        String status = sanitizeStatusCsvOrNull(request.getParameter("status").trim());
        if (status == null) return infoPayload("Invalid or missing filter: Status");

        String startDate = sanitizeDateOrEpochOrNull(request.getParameter("start_date").trim());
        if (startDate == null) return infoPayload("Invalid or missing filter: Start date (YYYY-MM-DD)");

        String endDate = sanitizeDateOrEpochOrNull(request.getParameter("end_date").trim());
        if (endDate == null) return infoPayload("Invalid or missing filter: End date (YYYY-MM-DD)");

        if (batchId == null || batchId.isBlank()) {
            return infoPayload("Invalid batch Id");
        }

        printLog("batchId: " + batchId + " locationId: " + locationIds + " productId: " + productIds
                + " supplierIds: " + supplierIds + " userIds: " + userIds
                + " categoryIds: " + categoryIds + " brandIds: " + brandIds
                + " startDate:" + startDate + " endDate " + endDate + " status " + status);

        return Salelocation.findQrcodeForBatchAndLocation(
                jdbcTemplate, batchId.trim(), locationIds, productIds, supplierIds,
                userIds, categoryIds, brandIds, startDate, endDate, status
        );
    }

    public Map<String, Object> getBillsForLocation(HttpServletRequest request, String locationId) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "productId", "supplierId", "userId",
                "categoryId", "brandId", "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter." + missing);
        }

        String safeLocationIds = sanitizeDigitsCsvOrNull(locationId);
        if (safeLocationIds == null) return infoPayload("Invalid location");

        String productIds = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productIds == null) return infoPayload("Invalid or missing filter: Product");

        String supplierIds = sanitizeDigitsCsvOrNull(request.getParameter("supplierId"));
        if (supplierIds == null) return infoPayload("Invalid or missing filter: Supplier");

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: Username");

        String categoryIds = sanitizeDigitsCsvOrNull(request.getParameter("categoryId"));
        if (categoryIds == null) return infoPayload("Invalid or missing filter: Category");

        String brandIds = sanitizeDigitsCsvOrNull(request.getParameter("brandId"));
        if (brandIds == null) return infoPayload("Invalid or missing filter: Brand");

        String status = sanitizeStatusCsvOrNull(request.getParameter("status").trim());
        if (status == null) return infoPayload("Invalid or missing filter: Status");

        String startDate = sanitizeDateOrEpochOrNull(request.getParameter("start_date").trim());
        if (startDate == null) return infoPayload("Invalid or missing filter: Start date (YYYY-MM-DD)");

        String endDate = sanitizeDateOrEpochOrNull(request.getParameter("end_date").trim());
        if (endDate == null) return infoPayload("Invalid or missing filter: End date (YYYY-MM-DD)");

        return Salelocation.findLocationBills(
                jdbcTemplate, safeLocationIds, productIds, supplierIds, userIds,
                categoryIds, brandIds, startDate, endDate, status
        );
    }
}
