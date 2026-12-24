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
import static com.coe.util.Common.*;

public class SaleProduct {

    public static final String ROUTE_PRODUCT_SALE = "/product/sale";

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd");

    public static List findAllSaleRowsForDropdowns(JdbcTemplate jdbcTemplate) {
        String sql = """
                SELECT sq.id AS scan_id,
                       TRIM(sq.q_rcode) AS qr_code,
                       sq.date_time AS scan_date_time,
                       sq.status AS scan_status,
                       sq.created_by AS user_id,
                       COALESCE(u.username, CAST(sq.created_by AS CHAR)) AS username,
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
                       ON u.userid = sq.created_by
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
        String limitSql = " Limit 12 ";

        StringBuilder sql = new StringBuilder("""
                SELECT pm.product_id,
                       pm.product_name,
                       COALESCE(SUM(COALESCE(p.sale_amount, b.selling_price, 0)), 0) AS total_sale,
                       COUNT(DISTINCT sq.id) AS sale_count,
                       COALESCE(pm.is_active, 1) AS product_status,
                       ROUND(COALESCE(AVG(COALESCE(b.purchase_price, p.purchase_amount, 0)), 0), 2) AS avg_purchase_amount,
                       ROUND(COALESCE(AVG(COALESCE(p.mrp, b.mrp, 0)), 0), 2) AS avg_mrp,
                       ROUND(COALESCE(AVG(COALESCE(p.batch_amount, b.selling_price, 0)), 0), 2) AS avg_batch_amount,
                       ROUND(COALESCE(AVG(COALESCE(p.profit_percent, 0)), 0), 2) AS avg_profit_percent,
                       ROUND(COALESCE(AVG(COALESCE(p.discount_percent, 0)), 0), 2) AS avg_discount_percent,
                       ROUND(COALESCE(AVG(COALESCE(p.discount_percent_on_batch, 0)), 0), 2) AS avg_discount_percent_on_batch,
                       COALESCE(
                           SUM(sd_batch.total_profit_loss),
                           SUM(
                               COALESCE(p.batch_amount, p.sale_amount, 0)
                               - COALESCE(b.purchase_price, p.purchase_amount, 0)
                           ),
                           0
                       ) AS profit_loss,
                       COALESCE(
                           SUM(sd_batch.total_purchase),
                           SUM(COALESCE(b.purchase_price, p.purchase_amount, 0)),
                           0
                       ) AS total_purchase_cost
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
                        ON u.userid = sq.created_by
                LEFT JOIN (
                    SELECT product_id,
                           batch_id,
                           COALESCE(SUM(profit_loss), 0) AS total_profit_loss,
                           COALESCE(SUM(purchase_price * quantity), 0) AS total_purchase
                    FROM sale_details
                    GROUP BY product_id, batch_id
                ) sd_batch
                        ON sd_batch.product_id = pm.product_id
                       AND (sd_batch.batch_id IS NULL OR sd_batch.batch_id = b.batch_id)
                WHERE 1 = 1
                """);

        List<Object> params = new ArrayList<>();

        if (productId != null && productId > 0) {
            sql.append(" AND pm.product_id = ?");
            params.add(productId);
            limitSql = "";
        }
        if (userId != null && userId > 0) {
            sql.append(" AND sq.created_by = ?");
            params.add(userId);
            limitSql = "";
        }
        if (supplierId != null && supplierId > 0) {
            sql.append(" AND b.supplier_id = ?");
            params.add(supplierId);
            limitSql = "";
        }
        if (categoryId != null && categoryId > 0) {
            sql.append(" AND p.category_id = ?");
            params.add(categoryId);
            limitSql = "";
        }
        if (brandId != null && brandId > 0) {
            sql.append(" AND p.brand_id = ?");
            params.add(brandId);
            limitSql = "";
        }
        if (locationId != null && locationId > 0) {
            sql.append(" AND u.location_id = ?");
            params.add(locationId);
            limitSql = "";
        }
        if (saleDate != null && !saleDate.isBlank()) {
            sql.append(" AND DATE(FROM_UNIXTIME(sq.date_time / 1000)) = ?");
            params.add(saleDate.trim());
            limitSql = "";
        }
        if ("Active".equalsIgnoreCase(status) || "1".equals(status)) {
            sql.append(" AND pm.is_active = 1");
        } else if ("Inactive".equalsIgnoreCase(status) || "0".equals(status)) {
            sql.append(" AND pm.is_active = 0");
        }

        sql.append("""
                 GROUP BY pm.product_id, pm.product_name, pm.is_active
                 ORDER BY total_sale DESC, pm.product_name ASC
                """+limitSql);

        List rows = new ArrayList<>();
        jdbcTemplate.query(sql.toString(), rs -> {
            Map<String, Object> m = new LinkedHashMap<>();
            int isActive = rs.getInt("product_status");
            m.put("productId", rs.getLong("product_id"));
            m.put("productName", rs.getString("product_name"));
            m.put("sale", rs.getBigDecimal("total_sale"));
            m.put("saleCount", rs.getInt("sale_count"));
            m.put("status", isActive == 1 ? "Active" : "Inactive");
            m.put("purchaseAmount", rs.getBigDecimal("total_purchase_cost"));
            m.put("avgPurchaseAmount", rs.getBigDecimal("avg_purchase_amount"));
            m.put("mrp", rs.getBigDecimal("avg_mrp"));
            m.put("batchAmount", rs.getBigDecimal("avg_batch_amount"));
            m.put("profitPercent", rs.getBigDecimal("avg_profit_percent"));
            m.put("discountPercent", rs.getBigDecimal("avg_discount_percent"));
            m.put("discountPercentOnBatch", rs.getBigDecimal("avg_discount_percent_on_batch"));
            m.put("profitLoss", rs.getBigDecimal("profit_loss"));
            rows.add(m);
        }, params.toArray());
        printLog("return here ----------> limitSql "+limitSql);
        return rows;
    }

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
                       ON u.userid = sq.created_by
                WHERE p.product_id = ?
                """);

        List<Object> params = new ArrayList<>();
        params.add(productId);

        if (userId != null && userId > 0) {
            sql.append(" AND sq.created_by = ?");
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
