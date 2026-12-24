package com.coe.entity;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Repository
public class Salelocation {

    private final JdbcTemplate jdbcTemplate;

    public Salelocation(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * Single initial API call to populate all 8 dropdowns on load.
     * Main table: scaned_qrcod -> product -> product_master, product_batch, user_name (via userid), location (via user_name.location_id).
     */
    public List findInitialDropdownRows() {
        String sql = """
            SELECT
                COALESCE(l.location_id, 0)                         AS location_id,
                COALESCE(NULLIF(CONCAT_WS(', ',
                    NULLIF(l.local_area, ''),
                    NULLIF(l.city, ''),
                    NULLIF(l.district, ''),
                    NULLIF(l.state, '')
                ), ''), '-')                                       AS location_label,
                CASE WHEN u.is_active = 1 AND u.is_deleted = 0
                     THEN 'Active' ELSE 'Inactive' END             AS location_status,
                pm.product_id                                      AS product_id,
                pm.product_name                                    AS product_name,
                u.userid                                           AS user_id,
                u.username                                         AS username,
                COALESCE(pb.supplier_id, s.supplier_id, 0)         AS supplier_id,
                COALESCE(s.supplier_name, pb.supplier_name, '-')   AS supplier_name,
                c.category_id                                      AS category_id,
                c.category_name                                    AS category_name,
                b.brand_id                                         AS brand_id,
                b.brand_name                                       AS brand_name,
                DATE(FROM_UNIXTIME(sq.date_time / 1000))           AS sale_date
            FROM scaned_qrcod sq
            INNER JOIN product p
                    ON p.qr_code = sq.q_rcode
            INNER JOIN product_master pm
                    ON pm.product_id = p.product_id
            INNER JOIN product_batch pb
                    ON pb.batch_id = p.batch_id
            INNER JOIN user_name u
                    ON u.userid = sq.created_by
            LEFT JOIN location l
                   ON l.location_id = u.location_id
            LEFT JOIN supplier s
                   ON s.supplier_id = pb.supplier_id
            LEFT JOIN categories c
                   ON c.category_id = p.category_id
            LEFT JOIN brand b
                   ON b.brand_id = p.brand_id
            ORDER BY location_label ASC, pm.product_name ASC
            """;

        return jdbcTemplate.query(sql, (rs, rowNum) -> {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("locationId", rs.getLong("location_id"));
            map.put("locationLabel", rs.getString("location_label"));
            map.put("locationStatus", rs.getString("location_status"));
            map.put("productId", rs.getLong("product_id"));
            map.put("productName", rs.getString("product_name"));
            map.put("userId", rs.getLong("user_id"));
            map.put("username", rs.getString("username"));
            map.put("supplierId", rs.getLong("supplier_id"));
            map.put("supplierName", rs.getString("supplier_name"));
            map.put("categoryId", rs.getLong("category_id"));
            map.put("categoryName", rs.getString("category_name"));
            map.put("brandId", rs.getLong("brand_id"));
            map.put("brandName", rs.getString("brand_name"));
            map.put("saleDate", rs.getString("sale_date"));
            return map;
        });
    }

    /**
     * Aggregated Location Wise Sale summary: location, sale, status (from user_name).
     */
    public List searchLocationSales(
            Long locationId,
            Long productId,
            Long userId,
            Long supplierId,
            Long categoryId,
            Long brandId,
            String saleDate,
            String status
    ) {
        StringBuilder sql = new StringBuilder("""
            SELECT
                COALESCE(l.location_id, 0)                         AS location_id,
                COALESCE(NULLIF(CONCAT_WS(', ',
                    NULLIF(l.local_area, ''),
                    NULLIF(l.city, ''),
                    NULLIF(l.district, ''),
                    NULLIF(l.state, '')
                ), ''), '-')                                       AS location_label,
                COALESCE(SUM(p.sale_amount), 0)                    AS total_sale,
                COALESCE(SUM(sd_batch.total_profit_loss), 0)       AS total_profit_loss,
                COALESCE(SUM(sd_batch.total_purchase), SUM(pb.purchase_price), 0)
                                                                   AS total_purchase,
                CASE WHEN MAX(CASE WHEN u.is_active = 1 AND u.is_deleted = 0 THEN 1 ELSE 0 END) = 1
                     THEN 'Active' ELSE 'Inactive' END             AS location_status
            FROM scaned_qrcod sq
            INNER JOIN product p
                    ON TRIM(p.qr_code) = TRIM(sq.q_rcode)
                   AND COALESCE(p.is_deleted, 0) = 0
            INNER JOIN product_master pm
                    ON pm.product_id = p.product_id
                   AND COALESCE(pm.is_deleted, 0) = 0
            INNER JOIN product_batch pb
                    ON pb.batch_id = p.batch_id
                   AND COALESCE(pb.is_deleted, 0) = 0
            INNER JOIN user_name u
                    ON u.userid = sq.created_by
            LEFT JOIN location l
                   ON l.location_id = u.location_id
            LEFT JOIN supplier s
                   ON s.supplier_id = pb.supplier_id
            LEFT JOIN categories c
                   ON c.category_id = p.category_id
            LEFT JOIN brand b
                   ON b.brand_id = p.brand_id
            LEFT JOIN (
                SELECT
                    product_id,
                    batch_id,
                    COALESCE(SUM(profit_loss), 0)                AS total_profit_loss,
                    COALESCE(SUM(purchase_price * quantity), 0) AS total_purchase
                FROM sale_details
                GROUP BY product_id, batch_id
            ) sd_batch
                    ON sd_batch.product_id = pm.product_id
                   AND (sd_batch.batch_id IS NULL OR sd_batch.batch_id = pb.batch_id)
            WHERE 1 = 1
            """);

        List<Object> params = new ArrayList<>();
        appendCommonFilters(sql, params, locationId, productId, userId, supplierId, categoryId, brandId, saleDate);

        if (status != null && !status.isBlank()) {
            if ("active".equalsIgnoreCase(status.trim())) {
                sql.append(" AND u.is_active = 1 AND u.is_deleted = 0");
            } else if ("inactive".equalsIgnoreCase(status.trim())) {
                sql.append(" AND (u.is_active <> 1 OR u.is_deleted <> 0)");
            }
        }

        sql.append(" GROUP BY location_id, location_label ORDER BY total_sale DESC, location_label ASC");

        return jdbcTemplate.query(sql.toString(), (rs, rowNum) -> {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("locationId", rs.getLong("location_id"));
            map.put("locationName", rs.getString("location_label"));
            map.put("sale", nz(rs.getBigDecimal("total_sale")));
            map.put("profitLoss", nz(rs.getBigDecimal("total_profit_loss")));
            map.put("purchaseAmount", nz(rs.getBigDecimal("total_purchase")));
            map.put("status", rs.getString("location_status"));
            return map;
        }, params.toArray());
    }

    /**
     * Expandable sub-table: product_batch rows for the selected location.
     */
    public List findBatchesForLocation(
            Long locationId,
            Long productId,
            Long userId,
            Long supplierId,
            Long categoryId,
            Long brandId,
            String saleDate
    ) {
        StringBuilder sql = new StringBuilder("""
            SELECT
                pb.batch_id                                        AS batch_id,
                pm.product_name                                    AS product_name,
                COALESCE(s.supplier_name, pb.supplier_name, '-')   AS supplier_name,
                COALESCE(pb.invoice_no, '-')                       AS invoice_no,
                pb.purchase_date                                   AS purchase_date,
                pb.manufacturing_date                              AS manufacturing_date,
                pb.expiry_date                                     AS expiry_date,
                pb.purchase_price                                  AS purchase_price,
                pb.mrp                                             AS mrp,
                pb.selling_price                                   AS selling_price,
                pb.quantity_received                               AS quantity_received,
                pb.quantity_available                              AS quantity_available,
                COUNT(sq.id)                                       AS sold_qty,
                COALESCE(SUM(p.sale_amount), 0)                    AS sold_amount,
                pb.batch_status                                    AS batch_status
            FROM scaned_qrcod sq
            INNER JOIN product p
                    ON p.qr_code = sq.q_rcode
            INNER JOIN product_master pm
                    ON pm.product_id = p.product_id
            INNER JOIN product_batch pb
                    ON pb.batch_id = p.batch_id
            INNER JOIN user_name u
                    ON u.userid = sq.created_by
            LEFT JOIN location l
                   ON l.location_id = u.location_id
            LEFT JOIN supplier s
                   ON s.supplier_id = pb.supplier_id
            LEFT JOIN categories c
                   ON c.category_id = p.category_id
            LEFT JOIN brand b
                   ON b.brand_id = p.brand_id
            WHERE COALESCE(l.location_id, 0) = ?
            """);

        List<Object> params = new ArrayList<>();
        params.add(locationId);
        appendCommonFilters(sql, params, null, productId, userId, supplierId, categoryId, brandId, saleDate);

        sql.append("""
             GROUP BY pb.batch_id, pm.product_name, s.supplier_name, pb.supplier_name,
                      pb.invoice_no, pb.purchase_date, pb.manufacturing_date, pb.expiry_date,
                      pb.purchase_price, pb.mrp, pb.selling_price,
                      pb.quantity_received, pb.quantity_available, pb.batch_status
             ORDER BY pb.purchase_date DESC, pb.batch_id DESC
            """);

        return jdbcTemplate.query(sql.toString(), (rs, rowNum) -> {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("batchId", rs.getString("batch_id"));
            map.put("productName", rs.getString("product_name"));
            map.put("supplierName", rs.getString("supplier_name"));
            map.put("invoiceNo", rs.getString("invoice_no"));
            map.put("purchaseDate", String.valueOf(rs.getObject("purchase_date") == null ? "-" : rs.getObject("purchase_date")));
            map.put("manufacturingDate", String.valueOf(rs.getObject("manufacturing_date") == null ? "-" : rs.getObject("manufacturing_date")));
            map.put("expiryDate", String.valueOf(rs.getObject("expiry_date") == null ? "-" : rs.getObject("expiry_date")));
            map.put("purchasePrice", rs.getBigDecimal("purchase_price"));
            map.put("mrp", rs.getBigDecimal("mrp"));
            map.put("sellingPrice", rs.getBigDecimal("selling_price"));
            map.put("quantityReceived", rs.getBigDecimal("quantity_received"));
            map.put("quantityAvailable", rs.getBigDecimal("quantity_available"));
            map.put("soldQty", rs.getLong("sold_qty"));
            map.put("soldAmount", rs.getBigDecimal("sold_amount"));
            map.put("batchStatus", rs.getString("batch_status"));
            return map;
        }, params.toArray());
    }

    /**
     * Popup query: product table details for a clicked batch_id.
     */
    public List findProductsByBatchId(String batchId) {
        String sql = """
            SELECT
                p.qr_code                                          AS qr_code,
                p.qr_image                                         AS qr_image,
                p.product_name                                     AS product_name,
                COALESCE(c.category_name, '-')                     AS category_name,
                COALESCE(b.brand_name, '-')                        AS brand_name,
                p.purchase_amount                                  AS purchase_amount,
                p.profit_percent                                   AS profit_percent,
                p.mrp                                              AS mrp,
                p.discount_percent                                 AS discount_percent,
                p.sale_amount                                      AS sale_amount,
                p.discount_percent_on_batch                        AS discount_percent_on_batch,
                p.batch_amount                                     AS batch_amount,
                CASE WHEN p.is_active = 1 AND p.is_deleted = 0
                     THEN 'Active' ELSE 'Inactive' END             AS status
            FROM product p
            LEFT JOIN categories c ON c.category_id = p.category_id
            LEFT JOIN brand b ON b.brand_id = p.brand_id
            WHERE p.batch_id = ?
            ORDER BY p.qr_code ASC
            """;

        return jdbcTemplate.query(sql, (rs, rowNum) -> mapProductRow(rs), batchId);
    }

    private Map<String, Object> mapProductRow(ResultSet rs) throws SQLException {
        Map<String, Object> map = new LinkedHashMap<>();
        byte[] imgBytes = rs.getBytes("qr_image");
        String qrImageBase64 = (imgBytes != null && imgBytes.length > 0)
                ? "data:image/png;base64," + Base64.getEncoder().encodeToString(imgBytes)
                : "";
        map.put("qrImageBase64", qrImageBase64);
        map.put("qrCode", rs.getString("qr_code"));
        map.put("productName", rs.getString("product_name"));
        map.put("categoryName", rs.getString("category_name"));
        map.put("brandName", rs.getString("brand_name"));
        map.put("purchaseAmount", nz(rs.getBigDecimal("purchase_amount")));
        map.put("profitPercent", nz(rs.getBigDecimal("profit_percent")));
        map.put("mrp", nz(rs.getBigDecimal("mrp")));
        map.put("discountPercent", nz(rs.getBigDecimal("discount_percent")));
        map.put("saleAmount", nz(rs.getBigDecimal("sale_amount")));
        map.put("discountPercentOnBatch", nz(rs.getBigDecimal("discount_percent_on_batch")));
        map.put("batchAmount", nz(rs.getBigDecimal("batch_amount")));
        map.put("status", rs.getString("status"));
        return map;
    }

    private void appendCommonFilters(
            StringBuilder sql,
            List<Object> params,
            Long locationId,
            Long productId,
            Long userId,
            Long supplierId,
            Long categoryId,
            Long brandId,
            String saleDate
    ) {
        if (locationId != null && locationId > 0) {
            sql.append(" AND COALESCE(l.location_id, 0) = ?");
            params.add(locationId);
        }
        if (productId != null && productId > 0) {
            sql.append(" AND pm.product_id = ?");
            params.add(productId);
        }
        if (userId != null && userId > 0) {
            sql.append(" AND u.userid = ?");
            params.add(userId);
        }
        if (supplierId != null && supplierId > 0) {
            sql.append(" AND COALESCE(pb.supplier_id, s.supplier_id, 0) = ?");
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
        if (saleDate != null && !saleDate.isBlank()) {
            sql.append(" AND DATE(FROM_UNIXTIME(sq.date_time / 1000)) = ?");
            params.add(saleDate.trim());
        }
    }

    private BigDecimal nz(BigDecimal val) {
        return val == null ? BigDecimal.ZERO : val;
    }
}
