package com.coe.entity;

import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class SaleProduct {

    public static final String ROUTE_PRODUCT_SALE = "/product/sale";

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd");

    /**
     * Single load query starting from scaned_qrcod.
     * Joins:
     *  - scaned_qrcod.q_rcode -> product.qr_code
     *  - product.product_id -> product_master.product_id
     *  - product.batch_id -> product_batch.batch_id
     *  - product.category_id -> categories.category_id
     *  - product.brand_id -> brand.brand_id
     *  - product_batch.supplier_id -> supplier.supplier_id
     *  - scaned_qrcod.userid -> user_name.userid
     *  - user_name.location_id -> location.location_id
     */
    public static List findAllSaleRowsForDropdowns(JdbcTemplate jdbcTemplate) {
        String sql = """
                SELECT sq.id AS scan_id,
                       TRIM(sq.q_rcode) AS qr_code,
                       sq.date_time AS scan_date_time,
                       sq.status AS scan_status,
                       sq.userid AS user_id,
                       COALESCE(u.username, CAST(sq.userid AS CHAR)) AS username,
                       u.location_id AS location_id,
                       TRIM(CONCAT_WS(', ',
                           NULLIF(TRIM(l.local_area), ''),
                           NULLIF(TRIM(l.city), ''),
                           NULLIF(TRIM(l.district), ''),
                           NULLIF(TRIM(l.state), ''),
                           NULLIF(TRIM(l.pincode), '')
                       )) AS location_label,
                       pm.product_id AS product_id,
                       COALESCE(pm.product_name, p.product_name, '') AS product_name,
                       COALESCE(pm.is_active, 1) AS product_status,
                       b.batch_id AS batch_id,
                       COALESCE(b.supplier_id, 0) AS supplier_id,
                       COALESCE(s.supplier_name, b.supplier_name, '') AS supplier_name,
                       COALESCE(p.category_id, 0) AS category_id,
                       COALESCE(c.category_name, '') AS category_name,
                       COALESCE(p.brand_id, 0) AS brand_id,
                       COALESCE(br.brand_name, '') AS brand_name,
                       COALESCE(p.sale_amount, b.selling_price, 0) AS sale_amount
                FROM scaned_qrcod sq
                INNER JOIN product p
                        ON TRIM(p.qr_code) = TRIM(sq.q_rcode)
                       AND COALESCE(p.is_deleted, 0) = 0
                INNER JOIN product_master pm
                        ON pm.product_id = p.product_id
                       AND COALESCE(pm.is_deleted, 0) = 0
                LEFT JOIN product_batch b
                       ON b.batch_id = p.batch_id
                      AND COALESCE(b.is_deleted, 0) = 0
                LEFT JOIN supplier s
                       ON s.supplier_id = b.supplier_id
                LEFT JOIN categories c
                       ON c.category_id = p.category_id
                LEFT JOIN brand br
                       ON br.brand_id = p.brand_id
                LEFT JOIN user_name u
                       ON u.userid = sq.userid
                LEFT JOIN location l
                       ON l.location_id = u.location_id
                WHERE COALESCE(pm.is_deleted, 0) = 0
                ORDER BY sq.date_time DESC, sq.id DESC
                """;

        List rows = new ArrayList<>();
        jdbcTemplate.query(sql, rs -> {
            Map<String, Object> m = new LinkedHashMap<>();
            long millis = rs.getLong("scan_date_time");
            String dateStr = "";
            if (millis > 0) {
                LocalDate ld = Instant.ofEpochMilli(millis).atZone(ZoneId.systemDefault()).toLocalDate();
                dateStr = ld.format(DATE_FMT);
            }
            int pActive = rs.getInt("product_status");

            m.put("productId", rs.getLong("product_id"));
            m.put("productName", rs.getString("product_name"));
            m.put("productStatus", pActive == 1 ? "Active" : "Inactive");
            m.put("userId", rs.getLong("user_id"));
            m.put("username", rs.getString("username"));
            m.put("supplierId", rs.getLong("supplier_id"));
            m.put("supplierName", rs.getString("supplier_name"));
            m.put("categoryId", rs.getLong("category_id"));
            m.put("categoryName", rs.getString("category_name"));
            m.put("brandId", rs.getLong("brand_id"));
            m.put("brandName", rs.getString("brand_name"));
            m.put("locationId", rs.getObject("location_id"));
            m.put("locationLabel", rs.getString("location_label"));
            m.put("saleDate", dateStr);
            m.put("batchId", rs.getString("batch_id"));
            m.put("qrCode", rs.getString("qr_code"));
            m.put("saleAmount", rs.getBigDecimal("sale_amount") != null ? rs.getBigDecimal("sale_amount") : BigDecimal.ZERO);
            rows.add(m);
        });
        return rows;
    }

    /**
     * Main search query: returns grouped Product Name, Sale total, Status.
     */
    public static List searchProductWiseSale(
            JdbcTemplate jdbcTemplate,
            Long productId,
            Long userId,
            Long supplierId,
            Long categoryId,
            Long brandId,
            Long locationId,
            String saleDate,
            String status
    ) {
        StringBuilder sql = new StringBuilder("""
                SELECT pm.product_id,
                       pm.product_name,
                       COALESCE(SUM(COALESCE(p.sale_amount, b.selling_price, 0)), 0) AS total_sale,
                       COUNT(DISTINCT sq.id) AS sale_count,
                       COALESCE(pm.is_active, 1) AS product_status
                FROM scaned_qrcod sq
                INNER JOIN product p
                        ON TRIM(p.qr_code) = TRIM(sq.q_rcode)
                       AND COALESCE(p.is_deleted, 0) = 0
                INNER JOIN product_master pm
                        ON pm.product_id = p.product_id
                       AND COALESCE(pm.is_deleted, 0) = 0
                LEFT JOIN product_batch b
                       ON b.batch_id = p.batch_id
                      AND COALESCE(b.is_deleted, 0) = 0
                LEFT JOIN user_name u
                       ON u.userid = sq.userid
                WHERE 1 = 1
                """);

        List<Object> params = new ArrayList<>();

        if (productId != null && productId > 0) {
            sql.append(" AND pm.product_id = ?");
            params.add(productId);
        }
        if (userId != null && userId > 0) {
            sql.append(" AND sq.userid = ?");
            params.add(userId);
        }
        if (supplierId != null && supplierId > 0) {
            sql.append(" AND b.supplier_id = ?");
            params.add(supplierId);
        }
        if (categoryId != null && categoryId > 0) {
            sql.append(" AND p.category_id = ?");
            params.add(categoryId);
        }
        if (brandId != null && brandId > 0) {
            sql.append(" AND p.brand_id = ?");
            params.add(brandId);
        }
        if (locationId != null && locationId > 0) {
            sql.append(" AND u.location_id = ?");
            params.add(locationId);
        }
        if (saleDate != null && !saleDate.isBlank()) {
            sql.append(" AND DATE(FROM_UNIXTIME(sq.date_time / 1000)) = ?");
            params.add(saleDate.trim());
        }
        if ("Active".equalsIgnoreCase(status) || "1".equals(status)) {
            sql.append(" AND pm.is_active = 1");
        } else if ("Inactive".equalsIgnoreCase(status) || "0".equals(status)) {
            sql.append(" AND pm.is_active = 0");
        }

        sql.append("""
                 GROUP BY pm.product_id, pm.product_name, pm.is_active
                 ORDER BY pm.product_name ASC
                """);

        List rows = new ArrayList<>();
        jdbcTemplate.query(sql.toString(), rs -> {
            Map<String, Object> m = new LinkedHashMap<>();
            int isActive = rs.getInt("product_status");
            m.put("productId", rs.getLong("product_id"));
            m.put("productName", rs.getString("product_name"));
            m.put("sale", rs.getBigDecimal("total_sale"));
            m.put("saleCount", rs.getInt("sale_count"));
            m.put("status", isActive == 1 ? "Active" : "Inactive");
            rows.add(m);
        }, params.toArray());
        return rows;
    }

    /**
     * Sub-table query when user clicks '>' on a product row: returns product_batch rows.
     */
    public static List findBatchesByProductId(
            JdbcTemplate jdbcTemplate,
            Long productId,
            Long userId,
            Long supplierId,
            Long categoryId,
            Long brandId,
            Long locationId,
            String saleDate
    ) {
        StringBuilder sql = new StringBuilder("""
                SELECT b.batch_id,
                       b.product_id,
                       COALESCE(s.supplier_name, b.supplier_name, '') AS supplier_name,
                       COALESCE(b.invoice_no, '') AS invoice_no,
                       b.purchase_date,
                       b.manufacturing_date,
                       b.expiry_date,
                       b.purchase_price,
                       b.mrp,
                       b.selling_price,
                       b.quantity_received,
                       b.quantity_available,
                       b.batch_status,
                       COALESCE(SUM(COALESCE(p.sale_amount, b.selling_price, 0)), 0) AS sold_amount,
                       COUNT(DISTINCT sq.id) AS sold_qty
                FROM scaned_qrcod sq
                INNER JOIN product p
                        ON TRIM(p.qr_code) = TRIM(sq.q_rcode)
                       AND COALESCE(p.is_deleted, 0) = 0
                INNER JOIN product_batch b
                        ON b.batch_id = p.batch_id
                       AND COALESCE(b.is_deleted, 0) = 0
                LEFT JOIN supplier s
                       ON s.supplier_id = b.supplier_id
                LEFT JOIN user_name u
                       ON u.userid = sq.userid
                WHERE p.product_id = ?
                """);

        List<Object> params = new ArrayList<>();
        params.add(productId);

        if (userId != null && userId > 0) {
            sql.append(" AND sq.userid = ?");
            params.add(userId);
        }
        if (supplierId != null && supplierId > 0) {
            sql.append(" AND b.supplier_id = ?");
            params.add(supplierId);
        }
        if (categoryId != null && categoryId > 0) {
            sql.append(" AND p.category_id = ?");
            params.add(categoryId);
        }
        if (brandId != null && brandId > 0) {
            sql.append(" AND p.brand_id = ?");
            params.add(brandId);
        }
        if (locationId != null && locationId > 0) {
            sql.append(" AND u.location_id = ?");
            params.add(locationId);
        }
        if (saleDate != null && !saleDate.isBlank()) {
            sql.append(" AND DATE(FROM_UNIXTIME(sq.date_time / 1000)) = ?");
            params.add(saleDate.trim());
        }

        sql.append("""
                 GROUP BY b.batch_id, b.product_id, s.supplier_name, b.supplier_name,
                          b.invoice_no, b.purchase_date, b.manufacturing_date, b.expiry_date,
                          b.purchase_price, b.mrp, b.selling_price, b.quantity_received,
                          b.quantity_available, b.batch_status
                 ORDER BY b.batch_id DESC
                """);

        List rows = new ArrayList<>();
        jdbcTemplate.query(sql.toString(), rs -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("batchId", rs.getString("batch_id"));
            m.put("productId", rs.getLong("product_id"));
            m.put("supplierName", rs.getString("supplier_name"));
            m.put("invoiceNo", rs.getString("invoice_no"));
            m.put("purchaseDate", rs.getDate("purchase_date"));
            m.put("manufacturingDate", rs.getDate("manufacturing_date"));
            m.put("expiryDate", rs.getDate("expiry_date"));
            m.put("purchasePrice", rs.getBigDecimal("purchase_price"));
            m.put("mrp", rs.getBigDecimal("mrp"));
            m.put("sellingPrice", rs.getBigDecimal("selling_price"));
            m.put("quantityReceived", rs.getBigDecimal("quantity_received"));
            m.put("quantityAvailable", rs.getBigDecimal("quantity_available"));
            m.put("soldQty", rs.getInt("sold_qty"));
            m.put("soldAmount", rs.getBigDecimal("sold_amount"));
            m.put("batchStatus", rs.getString("batch_status"));
            rows.add(m);
        }, params.toArray());
        return rows;
    }

    /**
     * Popup query when user clicks a product_batch link: returns product table details.
     */
    public static List findProductsByBatchId(JdbcTemplate jdbcTemplate, String batchId) {
        String sql = """
                SELECT p.product_id,
                       p.batch_id,
                       p.qr_code,
                       p.qr_image,
                       p.product_name,
                       COALESCE(c.category_name, '') AS category_name,
                       COALESCE(br.brand_name, '') AS brand_name,
                       p.purchase_amount,
                       p.profit_percent,
                       p.mrp,
                       p.discount_percent,
                       p.sale_amount,
                       p.discount_percent_on_batch,
                       p.batch_amount,
                       p.is_active,
                       COALESCE(u.username, CAST(p.created_by AS CHAR)) AS created_by_name,
                       p.created_datetime,
                       p.updated_at
                FROM product p
                LEFT JOIN categories c ON c.category_id = p.category_id
                LEFT JOIN brand br ON br.brand_id = p.brand_id
                LEFT JOIN user_name u ON CAST(u.userid AS CHAR) = CAST(p.created_by AS CHAR)
                WHERE p.batch_id = ? AND COALESCE(p.is_deleted, 0) = 0
                ORDER BY p.qr_code ASC
                """;

        List rows = new ArrayList<>();
        jdbcTemplate.query(sql, rs -> {
            Map<String, Object> m = new LinkedHashMap<>();
            byte[] img = rs.getBytes("qr_image");
            String b64 = (img != null && img.length > 0)
                    ? "data:image/png;base64," + Base64.getEncoder().encodeToString(img)
                    : "";
            int active = rs.getInt("is_active");
            Timestamp createdDt = rs.getTimestamp("created_datetime");

            m.put("batchId", rs.getString("batch_id"));
            m.put("qrCode", rs.getString("qr_code"));
            m.put("qrImageBase64", b64);
            m.put("productName", rs.getString("product_name"));
            m.put("categoryName", rs.getString("category_name"));
            m.put("brandName", rs.getString("brand_name"));
            m.put("purchaseAmount", rs.getBigDecimal("purchase_amount"));
            m.put("profitPercent", rs.getBigDecimal("profit_percent"));
            m.put("mrp", rs.getBigDecimal("mrp"));
            m.put("discountPercent", rs.getBigDecimal("discount_percent"));
            m.put("saleAmount", rs.getBigDecimal("sale_amount"));
            m.put("discountPercentOnBatch", rs.getBigDecimal("discount_percent_on_batch"));
            m.put("batchAmount", rs.getBigDecimal("batch_amount"));
            m.put("status", active == 1 ? "Active" : "Inactive");
            m.put("createdBy", rs.getString("created_by_name"));
            m.put("createdAt", createdDt);
            m.put("updatedAt", rs.getTimestamp("updated_at"));
            rows.add(m);
        }, batchId.trim());
        return rows;
    }
}
