package com.coe.service;

import com.coe.entity.Salesupplier;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

import static com.coe.util.Common.*;

@Service
public class SalesupplierService {

    private final Salesupplier salesupplier;
    private final JdbcTemplate jdbcTemplate;

    public SalesupplierService(Salesupplier salesupplier, JdbcTemplate jdbcTemplate) {
        this.salesupplier = salesupplier;
        this.jdbcTemplate = jdbcTemplate;
    }

    public Map<String, Object> getInitialDropdownData() {
        return reportPayload(salesupplier.findAllSaleRowsForDropdownTree());
    }

    public Map<String, Object> searchSupplierSales(HttpServletRequest request) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "supplierId", "productId", "userId",
                "categoryId", "brandId", "locationId",
                "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter." + missing);
        }

        String supplierIds = sanitizeDigitsCsvOrNull(request.getParameter("supplierId"));
        if (supplierIds == null) return infoPayload("Invalid or missing filter: Supplier");

        String productIds = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productIds == null) return infoPayload("Invalid or missing filter: Product");

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: Username");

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

        return Salesupplier.searchSupplierWiseSale(
                jdbcTemplate, supplierIds, productIds, userIds, categoryIds,
                brandIds, locationIds, startDate, endDate, status
        );
    }

    public Map<String, Object> getBatchesForSupplier(HttpServletRequest request, String supplierId) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "productId", "userId",
                "categoryId", "brandId", "locationId",
                "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter." + missing);
        }

        String productIds = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productIds == null) return infoPayload("Invalid or missing filter: Product");

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: Username");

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

        String safeSupplierIds = sanitizeDigitsCsvOrNull(supplierId);
        if (safeSupplierIds == null) {
            return infoPayload("Invalid supplier");
        }

        return Salesupplier.findBatchesBySupplierId(
                jdbcTemplate, safeSupplierIds, productIds, userIds, categoryIds,
                brandIds, locationIds, startDate, endDate, status
        );
    }

    public Map<String, Object> getQrcodeForBatchAndSupplier(HttpServletRequest request, String batchId) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "productId", "userId",
                "categoryId", "brandId", "supplierId", "locationId",
                "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter." + missing);
        }

        String productIds = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productIds == null) return infoPayload("Invalid or missing filter: Product");

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: Username");

        String categoryIds = sanitizeDigitsCsvOrNull(request.getParameter("categoryId"));
        if (categoryIds == null) return infoPayload("Invalid or missing filter: Category");

        String brandIds = sanitizeDigitsCsvOrNull(request.getParameter("brandId"));
        if (brandIds == null) return infoPayload("Invalid or missing filter: Brand");

        String supplierIds = sanitizeDigitsCsvOrNull(request.getParameter("supplierId"));
        if (supplierIds == null) return infoPayload("Invalid or missing filter: Supplier");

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

        printLog("batchId: " + batchId + " productId: " + productIds + " userIds: "
                + userIds + " supplierIds: " + supplierIds + " categoryIds " + categoryIds
                + " brandIds: " + brandIds + " locationIds: " + locationIds
                + " startDate:" + startDate + " endDate " + endDate + " status " + status);

        return Salesupplier.findQrcodeForBatchAndSupplier(
                jdbcTemplate, batchId.trim(), supplierIds, productIds, userIds,
                categoryIds, brandIds, locationIds, startDate, endDate, status
        );
    }

    public Map<String, Object> getBillsForSupplier(HttpServletRequest request, String supplierId) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "productId", "userId",
                "categoryId", "brandId", "locationId",
                "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter." + missing);
        }

        String productIds = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productIds == null) return infoPayload("Invalid or missing filter: Product");

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: Username");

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

        String safeSupplierIds = sanitizeDigitsCsvOrNull(supplierId);
        if (safeSupplierIds == null) {
            return infoPayload("Invalid supplier");
        }

        return Salesupplier.findSupplierBills(
                jdbcTemplate, safeSupplierIds, productIds, userIds,
                categoryIds, brandIds, locationIds, startDate, endDate, status
        );
    }
}
