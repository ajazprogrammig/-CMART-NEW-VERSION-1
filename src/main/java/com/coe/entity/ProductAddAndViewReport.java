package com.coe.entity;

import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.*;

import static com.coe.util.Common.*;

public class ProductAddAndViewReport {

    public record GeneratedQrcode(byte[] image, String qrCodeId, String generatedAt) {
    }

    public record QrInsertResult(String qrCode, byte[] qrBytes) {
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static List validatePriceAndDiscount(Map body) {
        List errors = new ArrayList();
        double purchase = toDouble(body, 0.0, "purchaseAmount", "purchase_price", "purchasePrice");
        double profitPct = toDouble(body, 0.0, "profitPercentage", "profitPercent", "profit_percent");
        double discMrp = toDouble(body, 0.0, "discountPercentage", "discountPercent", "discount_percent");
        double discBatch = toDouble(body, 0.0, "discountPercentOnBatch", "discount_percent_on_batch");

        double mrp = toDouble(body, -1.0, "mrp");
        if (mrp < 0) mrp = purchase * (1.0 + profitPct / 100.0);
        double saleAmt = toDouble(body, -1.0, "saleAmount", "selling_price", "sellingPrice");
        if (saleAmt < 0) saleAmt = mrp - (mrp * (discMrp / 100.0));
        double batchAmt = toDouble(body, -1.0, "batchAmount", "batch_amount");
        if (batchAmt < 0) batchAmt = mrp - (mrp * (discBatch / 100.0));

        if (discMrp < 0 || discMrp > 100 || discBatch < 0 || discBatch > 100) {
            errors.add("* Discount(%) 0% se 100% ke beech hona chahiye.");
        }
        if (!(purchase > 0) || !(mrp > 0)) {
            errors.add("* Purchase Amount aur MRP 0 se zyada hone chahiye.");
        }
        if (!(purchase < mrp && purchase < saleAmt && purchase < batchAmt)) {
            errors.add("* Purchase Amount hamesha MRP, Sale Amount aur Batch Amount se kam hona chahiye.");
        }
        if (!(mrp > purchase && mrp > saleAmt && mrp > batchAmt)) {
            errors.add("* MRP hamesha Purchase Amount, Sale Amount aur Batch Amount se zyada hona chahiye.");
        }
        if (!(saleAmt > purchase && saleAmt > batchAmt && saleAmt < mrp)) {
            errors.add("* Sale Amount Purchase Amount aur Batch Amount se zyada, aur MRP se kam hona chahiye.");
        }
        if (!(batchAmt > purchase && batchAmt < mrp && batchAmt < saleAmt)) {
            errors.add("* Batch Amount Purchase Amount se zyada, aur MRP aur Sale Amount se kam hona chahiye.");
        }
        return errors;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static Map<String, Object> findAllProductsReportJdbc(JdbcTemplate jdbcTemplate,
                                                                String batchId,
                                                                String productName,
                                                                String createdBy,
                                                                String fromDate,
                                                                String toDate) {
        final int MAX_ROWS = GetMaxRow();
        printLog("MAX_ROWS = " + MAX_ROWS + ".......");

        StringBuilder whereSql = new StringBuilder(" WHERE COALESCE(is_deleted, 0) = 0");
        List<Object> params = new ArrayList<>();
        boolean hasFilter = false;

        if (batchId != null && !batchId.isBlank()) {
            whereSql.append(" AND LOWER(COALESCE(batch_id, '')) LIKE LOWER(?)");
            params.add("%" + batchId.trim() + "%");
            hasFilter = true;
        }
        if (productName != null && !productName.isBlank()) {
            whereSql.append(" AND LOWER(COALESCE(product_name, '')) LIKE LOWER(?)");
            params.add("%" + productName.trim() + "%");
            hasFilter = true;
        }
        if (createdBy != null && !createdBy.isBlank()) {
            whereSql.append(" AND CAST(COALESCE(created_by, '') AS CHAR) LIKE ?");
            params.add("%" + createdBy.trim() + "%");
            hasFilter = true;
        }
        if (fromDate != null && !fromDate.isBlank()) {
            whereSql.append(" AND DATE(created_datetime) >= ?");
            params.add(fromDate.trim());
            hasFilter = true;
        }
        if (toDate != null && !toDate.isBlank()) {
            whereSql.append(" AND DATE(created_datetime) <= ?");
            params.add(toDate.trim());
            hasFilter = true;
        }

        long totalCount = -1L;
        boolean truncated = false;
        List<Object> queryParams = new ArrayList<>(params);

        StringBuilder sql = new StringBuilder("""
                SELECT product_id, batch_id, qr_code, product_name, nop,
                       purchase_amount, profit_percent, mrp, discount_percent,
                       sale_amount, discount_percent_on_batch, batch_amount,
                       category_id, brand_id, description, is_active, is_deleted,
                       created_by, created_datetime, update_by, updated_datetime
                FROM product
                """);
        sql.append(whereSql);
        sql.append(" ORDER BY created_datetime DESC, product_id DESC");

        if (!hasFilter) {
            sql.append(" LIMIT ?");
            queryParams.add(MAX_ROWS);
        } else {
            String countSql = "SELECT COUNT(*) FROM product" + whereSql;
            Long totalCountObj = jdbcTemplate.queryForObject(countSql, Long.class, params.toArray());
            totalCount = totalCountObj != null ? totalCountObj : 0L;
            if (totalCount > MAX_ROWS) {
                truncated = true;
                sql.append(" LIMIT ?");
                queryParams.add(MAX_ROWS);
            }
        }

        List rows = jdbcTemplate.queryForList(sql.toString(), queryParams.toArray());

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("totalCount", hasFilter ? totalCount : rows.size());
        resp.put("maxRows", MAX_ROWS);
        resp.put("truncated", truncated);
        if (truncated) {
            resp.put("message", "Showing first " + MAX_ROWS + " of " + totalCount + " matching records. Refine your filters to view specific entries.");
        }
        resp.put("data", rows);
        return resp;
    }

    @SuppressWarnings("rawtypes")
    public static Map<String, Object> findBatchesSql(JdbcTemplate jdbcTemplate,
                                                     String createdBy,
                                                     String productName,
                                                     String batchId,
                                                     String period,
                                                     String fromDate,
                                                     String toDate) {
        return findBatchesSql(jdbcTemplate, createdBy, productName, batchId, period, fromDate, toDate, null);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static Map<String, Object> findBatchesSql(JdbcTemplate jdbcTemplate,
                                                     String createdBy,
                                                     String productName,
                                                     String batchId,
                                                     String period,
                                                     String fromDate,
                                                     String toDate,
                                                     Integer limit) {
        final int MAX_ROWS = GetMaxRow();
        printLog("MAX_ROWS = " + MAX_ROWS + ".......");

        StringBuilder whereSql = new StringBuilder(" WHERE COALESCE(b.is_deleted, 0) = 0");
        List params = new ArrayList();
        boolean hasFilter = false;

        if (createdBy != null && !createdBy.isBlank()) {
            String trimmedCreator = createdBy.trim();
            whereSql.append("""
                     AND (
                         EXISTS (
                             SELECT 1 FROM user_name u_filter
                             WHERE u_filter.userid = b.created_by
                               AND u_filter.username = ?
                         )
                    """);
            params.add(trimmedCreator);
            try {
                long creatorId = Long.parseLong(trimmedCreator);
                whereSql.append(" OR b.created_by = ?");
                params.add(creatorId);
            } catch (NumberFormatException ignored) {
            }
            whereSql.append(")");
            hasFilter = true;
        }
        if (productName != null && !productName.isBlank()) {
            whereSql.append("""
                     AND EXISTS (
                         SELECT 1 FROM product_master pm_filter
                         WHERE pm_filter.product_id = b.product_id
                           AND LOWER(pm_filter.product_name) LIKE LOWER(?)
                     )
                    """);
            params.add("%" + productName.trim() + "%");
            hasFilter = true;
        }
        if (batchId != null && !batchId.isBlank()) {
            whereSql.append(" AND LOWER(b.batch_id) LIKE LOWER(?)");
            params.add("%" + batchId.trim() + "%");
            hasFilter = true;
        }
        if ("daily".equalsIgnoreCase(period)) {
            whereSql.append(" AND DATE(b.created_at) = CURDATE()");
            hasFilter = true;
        } else if ("weekly".equalsIgnoreCase(period)) {
            whereSql.append(" AND b.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)");
            hasFilter = true;
        } else if ("monthly".equalsIgnoreCase(period)) {
            whereSql.append(" AND b.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)");
            hasFilter = true;
        } else {
            if (fromDate != null && !fromDate.isBlank()) {
                whereSql.append(" AND DATE(b.created_at) >= ?");
                params.add(fromDate.trim());
                hasFilter = true;
            }
            if (toDate != null && !toDate.isBlank()) {
                whereSql.append(" AND DATE(b.created_at) <= ?");
                params.add(toDate.trim());
                hasFilter = true;
            }
        }

        String countSql = "SELECT COUNT(*) FROM product_batch b" + whereSql;
        Long totalCountObj = jdbcTemplate.queryForObject(countSql, Long.class, params.toArray());
        long totalCount = totalCountObj != null ? totalCountObj : 0L;

        int effectiveLimit = (limit != null && limit > 0) ? Math.min(limit, MAX_ROWS) : MAX_ROWS;
        boolean truncated = totalCount > effectiveLimit;

        List cteParams = new ArrayList(params);
        StringBuilder cteSql = new StringBuilder("""
                WITH filtered_batches AS (
                    SELECT b.batch_id, b.product_id, b.supplier_id, b.supplier_name, b.invoice_no,
                           b.purchase_date, b.manufacturing_date, b.expiry_date, b.quantity_received,
                           b.quantity_available, b.batch_status, b.purchase_price, b.mrp, b.selling_price,
                           b.is_active, b.created_by, b.created_at, b.updated_by, b.updated_at
                    FROM product_batch b
                """);
        cteSql.append(whereSql);
        cteSql.append(" ORDER BY b.created_at DESC, b.batch_id DESC LIMIT ?");
        cteParams.add(effectiveLimit);

        cteSql.append("""
                    ),
                    product_cte AS (
                        SELECT p.batch_id,
                               GROUP_CONCAT(DISTINCT p.qr_code ORDER BY p.qr_code SEPARATOR ', ') AS qr_code,
                               MAX(p.profit_percent) AS profit_percentage,
                               MAX(p.mrp) AS prod_mrp,
                               MAX(p.discount_percent) AS discount_percentage,
                               MAX(p.sale_amount) AS prod_sale_amount,
                               MAX(p.discount_percent_on_batch) AS discount_percent_on_batch,
                               MAX(p.batch_amount) AS batch_amount,
                               MAX(p.is_active) AS prod_is_active,
                               MAX(p.category_id) AS category_id,
                               MAX(p.brand_id) AS brand_id,
                               MAX(p.update_by) AS prod_update_by,
                               MAX(p.updated_by) AS prod_updated_by,
                               MAX(p.updated_datetime) AS prod_updated_datetime,
                               MAX(p.updated_at) AS prod_updated_at
                        FROM product p
                        INNER JOIN filtered_batches fb ON fb.batch_id = p.batch_id
                        WHERE COALESCE(p.is_deleted, 0) = 0
                        GROUP BY p.batch_id
                    ),
                    product_master_cte AS (
                        SELECT pm.product_id, pm.product_name
                        FROM product_master pm
                        WHERE pm.product_id IN (SELECT DISTINCT product_id FROM filtered_batches)
                    ),
                    categories_cte AS (
                        SELECT c.category_id, c.category_name, c.category_code
                        FROM categories c
                        WHERE c.category_id IN (SELECT DISTINCT category_id FROM product_cte WHERE category_id IS NOT NULL)
                    ),
                    brand_cte AS (
                        SELECT br.brand_id, br.brand_name, br.brand_code
                        FROM brand br
                        WHERE br.brand_id IN (SELECT DISTINCT brand_id FROM product_cte WHERE brand_id IS NOT NULL)
                    ),
                    supplier_cte AS (
                        SELECT s.supplier_id, s.supplier_name
                        FROM supplier s
                        WHERE s.supplier_id IN (SELECT DISTINCT supplier_id FROM filtered_batches WHERE supplier_id IS NOT NULL)
                    ),
                    user_ids_cte AS (
                        SELECT DISTINCT created_by AS userid FROM filtered_batches WHERE created_by IS NOT NULL
                        UNION
                        SELECT DISTINCT updated_by AS userid FROM filtered_batches WHERE updated_by IS NOT NULL
                        UNION
                        SELECT DISTINCT prod_updated_by AS userid FROM product_cte WHERE prod_updated_by IS NOT NULL
                    ),
                    user_name_cte AS (
                        SELECT u.userid, u.username
                        FROM user_name u
                        INNER JOIN user_ids_cte ui ON ui.userid = u.userid
                    )
                    SELECT b.batch_id, b.product_id, COALESCE(pm.product_name, '') AS product_name,
                           COALESCE(c.category_name, '') AS category_name, COALESCE(c.category_code, '') AS category_code,
                           COALESCE(br.brand_name, '') AS brand_name, COALESCE(br.brand_code, '') AS brand_code,
                           COALESCE(s.supplier_name, b.supplier_name, '') AS supplier_name,
                           COALESCE(b.invoice_no, '') AS invoice_no, COALESCE(p.qr_code, '') AS qr_code,
                           b.purchase_date AS purchase_datetime, b.manufacturing_date AS manufacturing_datetime,
                           b.expiry_date AS expiry_datetime, b.quantity_received AS number_of_product,
                           b.quantity_available, b.batch_status, b.purchase_price AS purchase_amount,
                           COALESCE(p.profit_percentage, 0) AS profit_percentage, COALESCE(p.prod_mrp, b.mrp, 0) AS mrp,
                           COALESCE(p.discount_percentage, 0) AS discount_percentage,
                           COALESCE(p.prod_sale_amount, b.selling_price, 0) AS sale_amount,
                           COALESCE(p.discount_percent_on_batch, 0) AS discount_percent_on_batch,
                           COALESCE(p.batch_amount, 0) AS batch_amount,
                           COALESCE(p.prod_is_active, b.is_active, 1) AS is_active,
                           b.created_at AS created_datetime,
                           COALESCE(uc.username, CAST(b.created_by AS CHAR)) AS created_by,
                           COALESCE(uu.username, p.prod_update_by, CAST(COALESCE(p.prod_updated_by, b.updated_by) AS CHAR)) AS updated_by,
                           CASE
                               WHEN COALESCE(uu.username, p.prod_update_by, CAST(COALESCE(p.prod_updated_by, b.updated_by) AS CHAR)) IS NULL
                                   THEN NULL
                               ELSE COALESCE(p.prod_updated_datetime, p.prod_updated_at, b.updated_at)
                           END AS updated_at
                    FROM filtered_batches b
                    LEFT JOIN product_cte p ON p.batch_id = b.batch_id
                    LEFT JOIN product_master_cte pm ON pm.product_id = b.product_id
                    LEFT JOIN categories_cte c ON c.category_id = p.category_id
                    LEFT JOIN brand_cte br ON br.brand_id = p.brand_id
                    LEFT JOIN supplier_cte s ON s.supplier_id = b.supplier_id
                    LEFT JOIN user_name_cte uc ON uc.userid = b.created_by
                    LEFT JOIN user_name_cte uu ON uu.userid = COALESCE(p.prod_updated_by, b.updated_by)
                    ORDER BY b.created_at DESC, b.batch_id DESC
                """);

        List rows = new ArrayList();
        jdbcTemplate.query(cteSql.toString(), rs -> {
            Map m = new LinkedHashMap();
            int active = rs.getInt("is_active");
            m.put("batchId", rs.getString("batch_id"));
            m.put("productId", rs.getLong("product_id"));
            m.put("productName", rs.getString("product_name"));
            m.put("categoryName", rs.getString("category_name"));
            m.put("categoryCode", rs.getString("category_code"));
            m.put("brandName", rs.getString("brand_name"));
            m.put("brandCode", rs.getString("brand_code"));
            m.put("supplierName", rs.getString("supplier_name"));
            m.put("invoiceNo", rs.getString("invoice_no"));
            m.put("qrCode", rs.getString("qr_code"));
            m.put("purchaseDate", rs.getTimestamp("purchase_datetime"));
            m.put("manufacturingDate", rs.getTimestamp("manufacturing_datetime"));
            m.put("expiryDate", rs.getTimestamp("expiry_datetime"));
            m.put("numberOfProduct", rs.getBigDecimal("number_of_product"));
            m.put("quantityAvailable", rs.getBigDecimal("quantity_available"));
            m.put("batchStatus", rs.getString("batch_status"));
            m.put("purchaseAmount", rs.getBigDecimal("purchase_amount"));
            m.put("profitPercentage", rs.getBigDecimal("profit_percentage"));
            m.put("mrp", rs.getBigDecimal("mrp"));
            m.put("discountPercentage", rs.getBigDecimal("discount_percentage"));
            m.put("saleAmount", rs.getBigDecimal("sale_amount"));
            m.put("discountPercentOnBatch", rs.getBigDecimal("discount_percent_on_batch"));
            m.put("batchAmount", rs.getBigDecimal("batch_amount"));
            m.put("isActive", active);
            m.put("status", active == 1 ? "Active" : "Inactive");
            m.put("createdDatetime", rs.getTimestamp("created_datetime"));
            m.put("createdBy", rs.getString("created_by"));
            m.put("updatedBy", rs.getString("updated_by"));
            m.put("updatedAt", rs.getTimestamp("updated_at"));
            rows.add(m);
        }, cteParams.toArray());

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("totalCount", totalCount);
        resp.put("maxRows", MAX_ROWS);
        resp.put("truncated", truncated);
        if (truncated) {
            String suffix = hasFilter ? " Apply filters to narrow results." : "";
            resp.put("message", "Showing first " + effectiveLimit + " of " + totalCount + " batch records." + suffix);
        }
        resp.put("data", rows);
        return resp;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static List findProductsByBatchIdSql(JdbcTemplate jdbcTemplate, String batchId) {
        final int MAX_ROWS = GetMaxRow();
        String sql = """
                SELECT p.product_id, p.batch_id, p.qr_code, p.qr_image, p.product_name,
                       COALESCE(c.category_name, '') AS category_name, COALESCE(br.brand_name, '') AS brand_name,
                       COALESCE(b.supplier_name, '') AS supplier_name, COALESCE(b.invoice_no, '') AS invoice_no,
                       b.purchase_date, b.manufacturing_date, b.expiry_date,
                       p.purchase_amount, p.profit_percent, p.mrp, p.discount_percent,
                       p.sale_amount, p.discount_percent_on_batch, p.batch_amount,
                       p.description, p.is_active, p.created_by,
                       COALESCE(uc.username, CAST(p.created_by AS CHAR)) AS created_by_name,
                       p.created_datetime, p.updated_by,
                       COALESCE(uu.username, p.update_by, CAST(p.updated_by AS CHAR)) AS updated_by_name,
                       CASE
                           WHEN COALESCE(uu.username, p.update_by, CAST(p.updated_by AS CHAR)) IS NULL
                               THEN NULL
                           ELSE COALESCE(p.updated_datetime, p.updated_at)
                       END AS updated_at
                FROM product p
                LEFT JOIN product_batch b ON b.batch_id = p.batch_id
                LEFT JOIN categories c ON c.category_id = p.category_id
                LEFT JOIN brand br ON br.brand_id = p.brand_id
                LEFT JOIN user_name uc ON uc.userid = p.created_by
                LEFT JOIN user_name uu ON uu.userid = p.updated_by
                WHERE p.batch_id = ? AND COALESCE(p.is_deleted, 0) = 0
                ORDER BY p.qr_code ASC
                LIMIT ?
                """;
        List rows = new ArrayList();
        jdbcTemplate.query(sql, rs -> {
            Map m = new LinkedHashMap();
            byte[] img = rs.getBytes("qr_image");
            String b64 = (img != null && img.length > 0)
                    ? "data:image/png;base64," + Base64.getEncoder().encodeToString(img) : "";
            int active = rs.getInt("is_active");
            BigDecimal purchaseAmt = rs.getBigDecimal("purchase_amount");
            BigDecimal saleAmt = rs.getBigDecimal("sale_amount");
            m.put("batchId", rs.getString("batch_id"));
            m.put("qrCode", rs.getString("qr_code"));
            m.put("qrImageBase64", b64);
            m.put("productName", rs.getString("product_name"));
            m.put("categoryName", rs.getString("category_name"));
            m.put("brandName", rs.getString("brand_name"));
            m.put("supplierName", rs.getString("supplier_name"));
            m.put("invoiceNo", rs.getString("invoice_no"));
            m.put("purchaseDate", rs.getDate("purchase_date"));
            m.put("manufacturingDate", rs.getDate("manufacturing_date"));
            m.put("expiryDate", rs.getDate("expiry_date"));
            m.put("purchaseAmount", purchaseAmt);
            m.put("profitPercent", rs.getBigDecimal("profit_percent"));
            m.put("mrp", rs.getBigDecimal("mrp"));
            m.put("discountPercent", rs.getBigDecimal("discount_percent"));
            m.put("saleAmount", saleAmt);
            m.put("discountPercentOnBatch", rs.getBigDecimal("discount_percent_on_batch"));
            m.put("batchAmount", rs.getBigDecimal("batch_amount"));
            m.put("price1", purchaseAmt);
            m.put("price2", saleAmt);
            m.put("description", rs.getString("description"));
            m.put("isActive", active);
            m.put("status", active == 1 ? "Active" : "Inactive");
            m.put("createdBy", rs.getObject("created_by"));
            m.put("createdByName", rs.getString("created_by_name"));
            m.put("createdDatetime", rs.getTimestamp("created_datetime"));
            m.put("updatedBy", rs.getObject("updated_by"));
            m.put("updatedByName", rs.getString("updated_by_name"));
            m.put("updatedAt", rs.getTimestamp("updated_at"));
            rows.add(m);
        }, batchId.trim(), MAX_ROWS);
        return rows;
    }

    @SuppressWarnings("rawtypes")
    public static Boolean updateBatchSql(JdbcTemplate jdbcTemplate, String batchId, Map safe, Integer actorId) {
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());
        Integer pCnt = jdbcTemplate.update(
                "UPDATE product SET is_active = 0, is_deleted = 1, updated_by = ?, updated_at = ? WHERE batch_id = ? AND is_deleted = 0",
                actorId, now, batchId.trim());
        Integer bCnt = jdbcTemplate.update(
                "UPDATE product_batch SET is_active = 0, is_deleted = 1, updated_by = ?, updated_at = ? WHERE batch_id = ? AND is_deleted = 0",
                actorId, now, batchId.trim());
        return pCnt > 0 & bCnt > 0;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static Map buildValidationErrorBody(List errors) {
        Map out = new LinkedHashMap();
        out.put("success", false);
        out.put("code", "PRICE_DISCOUNT_VALIDATION_FAILED");
        out.put("message", "Price / Discount Sahi Nahi Hai");
        out.put("errors", errors);
        return out;
    }

    private static double toDouble(Map body, double fallback, String... keys) {
        if (body == null) return fallback;
        for (String k : keys) {
            Object v = body.get(k);
            if (v != null && !v.toString().trim().isEmpty()) {
                try {
                    return Double.parseDouble(v.toString().trim());
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return fallback;
    }
}
