package com.coe.service;

import com.coe.entity.SaleUsername;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;
import java.util.Map;

import static com.coe.util.Common.*;

@Service
public class SaleUsernameService {

    private final SaleUsername saleUsername;
    private final JdbcTemplate jdbcTemplate;

    public SaleUsernameService(SaleUsername saleUsername, JdbcTemplate jdbcTemplate) {
        this.saleUsername = saleUsername;
        this.jdbcTemplate = jdbcTemplate;
    }

    public Map<String, Object> getInitialDropdownData() {
        return reportPayload(saleUsername.findAllSaleRowsForDropdownTree());
    }

    public Map<String, Object> searchUsernameSales(HttpServletRequest request) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "userId", "productId", "supplierId",
                "categoryId", "brandId", "locationId",
                "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter." + missing);
        }

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: Username");

        String productIds = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productIds == null) return infoPayload("Invalid or missing filter: Product");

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

        return SaleUsername.searchUsernameWiseSale(
                jdbcTemplate, userIds, productIds, supplierIds, categoryIds,
                brandIds, locationIds, startDate, endDate, status
        );
    }

    public Map<String, Object> getBatchesForUsername(HttpServletRequest request, String userId) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "productId", "supplierId",
                "categoryId", "brandId", "locationId",
                "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter." + missing);
        }

        String productIds = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productIds == null) return infoPayload("Invalid or missing filter: Product");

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

        String UserIds = sanitizeDigitsCsvOrNull(userId);
        if (UserIds == null) {
            return infoPayload("Invalid user");
        }

        return SaleUsername.findBatchesByUserId(
                jdbcTemplate, UserIds, productIds, supplierIds, categoryIds,
                brandIds, locationIds, startDate, endDate, status
        );
    }

    public Map<String, Object> getQrcodeForBatchAndUsername(HttpServletRequest request, String batchId) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "productId", "supplierId",
                "categoryId", "brandId", "userId", "locationId",
                "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter." + missing);
        }

        String productIds = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productIds == null) return infoPayload("Invalid or missing filter: Product");

        String supplierIds = sanitizeDigitsCsvOrNull(request.getParameter("supplierId"));
        if (supplierIds == null) return infoPayload("Invalid or missing filter: Supplier");

        String categoryIds = sanitizeDigitsCsvOrNull(request.getParameter("categoryId"));
        if (categoryIds == null) return infoPayload("Invalid or missing filter: Category");

        String brandIds = sanitizeDigitsCsvOrNull(request.getParameter("brandId"));
        if (brandIds == null) return infoPayload("Invalid or missing filter: Brand");

        String userIds = sanitizeDigitsCsvOrNull(request.getParameter("userId"));
        if (userIds == null) return infoPayload("Invalid or missing filter: Username");

        String locationIds = sanitizeDigitsCsvOrNull(request.getParameter("locationId"));
        if (locationIds == null) return infoPayload("Invalid or missing filter: Location");

        String status = sanitizeStatusCsvOrNull(request.getParameter("status").trim());
        if (status == null) return infoPayload("Invalid or missing filter: Status");

        String startDate = sanitizeDateOrEpochOrNull(request.getParameter("start_date").trim());
        if (startDate == null) return infoPayload("Invalid or missing filter: Start date (YYYY-MM-DD)");

        String endDate = sanitizeDateOrEpochOrNull(request.getParameter("end_date").trim());
        if (endDate == null) return infoPayload("Invalid or missing filter: End date (YYYY-MM-DD)");

        if (batchId == null) {
            return infoPayload("Invalid batch Id");
        }

        printLog("batchId: "+batchId+ " productId: "+productIds+ " userIds: "
                +userIds+ " supplierIds: "+supplierIds+ " categoryIds "+categoryIds
                +" brandIds: "+brandIds+ " locationIds: "+locationIds
                + " startDate:"+startDate+ " endDate "+endDate+ " status "+status);


        return SaleUsername.findQrcodeForBatchAndUsername(
                jdbcTemplate, batchId, userIds, productIds, supplierIds, categoryIds,
                brandIds, locationIds, startDate, endDate, status
        );
    }

    public Map<String, Object> getBillsForUsername(HttpServletRequest request, String userId) {
        List<String> requiredKeys = List.of(
                "start_date", "end_date",
                "productId", "supplierId",
                "categoryId", "brandId", "locationId",
                "status"
        );
        List<String> missing = findMissingParams(request::getParameter, requiredKeys);
        if (!missing.isEmpty()) {
            return infoPayload("Please provide valid filter." + missing);
        }

        String productIds = sanitizeDigitsCsvOrNull(request.getParameter("productId"));
        if (productIds == null) return infoPayload("Invalid or missing filter: Product");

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

        if (userId == null || userId.length() <= 0) {
            return infoPayload("Invalid user");
        }
        String safeUserIds = sanitizeDigitsCsvOrNull(userId);
        if (safeUserIds == null) {
            return infoPayload("Invalid user");
        }

        return SaleUsername.findUsernameBills(
                jdbcTemplate, safeUserIds, productIds, supplierIds,
                categoryIds, brandIds, locationIds, startDate, endDate, status
        );
    }
}
