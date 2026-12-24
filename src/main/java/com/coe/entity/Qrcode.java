package com.coe.entity;

import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static com.coe.util.Common.*;

public class Qrcode {

    private Long id;
    private String batchId;
    private String qrCode;
    private byte[] qrImage;

    private String productName;
    private Integer nop;
    private Integer numberOfProduct;
    private String invoiceNo;

    private String categoryName;
    private String categoryCode;

    private Long brandId;
    private String brandName;
    private String brandCode;

    private String supplierName;

    private LocalDateTime purchaseDateTime;
    private LocalDateTime manufacturingDateTime;
    private LocalDateTime expiryDateTime;

    private BigDecimal purchaseAmount;
    private BigDecimal profitPercent;
    private BigDecimal mrp;
    private BigDecimal discountPercent;
    private BigDecimal saleAmount;
    private BigDecimal discountPercentOnBatch;
    private BigDecimal batchAmount;

    private String createdBy;
    private LocalDateTime createdDatetime;
    private String updatedBy;
    private LocalDateTime updatedDatetime;
    private Integer isActive;
    private Integer isDeleted;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getBatchId() {
        return batchId;
    }

    public void setBatchId(String batchId) {
        this.batchId = batchId;
    }

    public String getQrCode() {
        return qrCode;
    }

    public void setQrCode(String qrCode) {
        this.qrCode = qrCode;
    }

    public byte[] getQrImage() {
        return qrImage;
    }

    public void setQrImage(byte[] qrImage) {
        this.qrImage = qrImage;
    }

    public String getProductName() {
        return productName;
    }

    public void setProductName(String productName) {
        this.productName = productName;
    }

    public Integer getNop() {
        return nop;
    }

    public void setNop(Integer nop) {
        this.nop = nop;
    }

    public Integer getNumberOfProduct() {
        return numberOfProduct;
    }

    public void setNumberOfProduct(Integer numberOfProduct) {
        this.numberOfProduct = numberOfProduct;
    }

    public String getInvoiceNo() {
        return invoiceNo;
    }

    public void setInvoiceNo(String invoiceNo) {
        this.invoiceNo = invoiceNo;
    }

    public String getCategoryName() {
        return categoryName;
    }

    public void setCategoryName(String categoryName) {
        this.categoryName = categoryName;
    }

    public String getCategoryCode() {
        return categoryCode;
    }

    public void setCategoryCode(String categoryCode) {
        this.categoryCode = categoryCode;
    }

    public Long getBrandId() {
        return brandId;
    }

    public void setBrandId(Long brandId) {
        this.brandId = brandId;
    }

    public String getBrandName() {
        return brandName;
    }

    public void setBrandName(String brandName) {
        this.brandName = brandName;
    }

    public String getBrandCode() {
        return brandCode;
    }

    public void setBrandCode(String brandCode) {
        this.brandCode = brandCode;
    }

    public String getSupplierName() {
        return supplierName;
    }

    public void setSupplierName(String supplierName) {
        this.supplierName = supplierName;
    }

    public LocalDateTime getPurchaseDateTime() {
        return purchaseDateTime;
    }

    public void setPurchaseDateTime(LocalDateTime purchaseDateTime) {
        this.purchaseDateTime = purchaseDateTime;
    }

    public LocalDateTime getManufacturingDateTime() {
        return manufacturingDateTime;
    }

    public void setManufacturingDateTime(LocalDateTime manufacturingDateTime) {
        this.manufacturingDateTime = manufacturingDateTime;
    }

    public LocalDateTime getExpiryDateTime() {
        return expiryDateTime;
    }

    public void setExpiryDateTime(LocalDateTime expiryDateTime) {
        this.expiryDateTime = expiryDateTime;
    }

    public BigDecimal getPurchaseAmount() {
        return purchaseAmount;
    }

    public void setPurchaseAmount(BigDecimal purchaseAmount) {
        this.purchaseAmount = purchaseAmount;
    }

    public BigDecimal getProfitPercent() {
        return profitPercent;
    }

    public void setProfitPercent(BigDecimal profitPercent) {
        this.profitPercent = profitPercent;
    }

    public BigDecimal getMrp() {
        return mrp;
    }

    public void setMrp(BigDecimal mrp) {
        this.mrp = mrp;
    }

    public BigDecimal getDiscountPercent() {
        return discountPercent;
    }

    public void setDiscountPercent(BigDecimal discountPercent) {
        this.discountPercent = discountPercent;
    }

    public BigDecimal getSaleAmount() {
        return saleAmount;
    }

    public void setSaleAmount(BigDecimal saleAmount) {
        this.saleAmount = saleAmount;
    }

    public BigDecimal getDiscountPercentOnBatch() {
        return discountPercentOnBatch;
    }

    public void setDiscountPercentOnBatch(BigDecimal discountPercentOnBatch) {
        this.discountPercentOnBatch = discountPercentOnBatch;
    }

    public BigDecimal getBatchAmount() {
        return batchAmount;
    }

    public void setBatchAmount(BigDecimal batchAmount) {
        this.batchAmount = batchAmount;
    }

    public String getCreatedBy() {
        return createdBy;
    }

    public void setCreatedBy(String createdBy) {
        this.createdBy = createdBy;
    }

    public LocalDateTime getCreatedDatetime() {
        return createdDatetime;
    }

    public void setCreatedDatetime(LocalDateTime createdDatetime) {
        this.createdDatetime = createdDatetime;
    }

    public String getUpdatedBy() {
        return updatedBy;
    }

    public void setUpdatedBy(String updatedBy) {
        this.updatedBy = updatedBy;
    }

    public LocalDateTime getUpdatedDatetime() {
        return updatedDatetime;
    }

    public void setUpdatedDatetime(LocalDateTime updatedDatetime) {
        this.updatedDatetime = updatedDatetime;
    }

    public Integer getIsActive() {
        return isActive;
    }

    public void setIsActive(Integer isActive) {
        this.isActive = isActive;
    }

    public Integer getIsDeleted() {
        return isDeleted;
    }

    public void setIsDeleted(Integer isDeleted) {
        this.isDeleted = isDeleted;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static List validatePriceAndDiscount(Map body) {
        List errors = new ArrayList();
        double purchase = toDouble(body, 0.0, "purchaseAmount", "purchase_price", "purchasePrice");
        double profitPct = toDouble(body, 0.0, "profitPercentage", "profitPercent", "profit_percent");
        double discMrp = toDouble(body, 0.0, "discountPercentage", "discountPercent", "discount_percent");
        double discBatch = toDouble(body, 0.0, "discountPercentOnBatch", "discount_percent_on_batch");

        double mrp = toDouble(body, -1.0, "mrp");
        if (mrp < 0) {
            mrp = purchase * (1.0 + profitPct / 100.0);
        }
        double saleAmt = toDouble(body, -1.0, "saleAmount", "selling_price", "sellingPrice");
        if (saleAmt < 0) {
            saleAmt = mrp - (mrp * (discMrp / 100.0));
        }
        double batchAmt = toDouble(body, -1.0, "batchAmount", "batch_amount");
        if (batchAmt < 0) {
            batchAmt = mrp - (mrp * (discBatch / 100.0));
        }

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

    @SuppressWarnings("rawtypes")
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

    @SuppressWarnings("rawtypes")
    public static List findBatchesSql(JdbcTemplate jdbcTemplate,
                                      String createdBy,
                                      String productName,
                                      String batchId,
                                      String period,
                                      String fromDate,
                                      String toDate) {
        return findBatchesSql(jdbcTemplate, createdBy, productName, batchId, period, fromDate, toDate, 12);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static List findBatchesSql(JdbcTemplate jdbcTemplate,
                                      String createdBy,
                                      String productName,
                                      String batchId,
                                      String period,
                                      String fromDate,
                                      String toDate,
                                      Integer limit) {
        StringBuilder sql = new StringBuilder("""
                SELECT b.batch_id,
                       b.product_id,
                       pm.product_name,
                       COALESCE(c.category_name, '') AS category_name,
                       COALESCE(c.category_code, '') AS category_code,
                       COALESCE(br.brand_name, '') AS brand_name,
                       COALESCE(br.brand_code, '') AS brand_code,
                       COALESCE(s.supplier_name, b.supplier_name, '') AS supplier_name,
                       COALESCE(b.invoice_no, '') AS invoice_no,
                       COALESCE(GROUP_CONCAT(DISTINCT p.qr_code ORDER BY p.qr_code SEPARATOR ', '), '') AS qr_code,
                       b.purchase_date AS purchase_datetime,
                       b.manufacturing_date AS manufacturing_datetime,
                       b.expiry_date AS expiry_datetime,
                       b.quantity_received AS number_of_product,
                       b.quantity_available,
                       b.batch_status,
                       b.purchase_price AS purchase_amount,
                       COALESCE(MAX(p.profit_percent), 0) AS profit_percentage,
                       COALESCE(MAX(p.mrp), b.mrp, 0) AS mrp,
                       COALESCE(MAX(p.discount_percent), 0) AS discount_percentage,
                       COALESCE(MAX(p.sale_amount), b.selling_price, 0) AS sale_amount,
                       COALESCE(MAX(p.discount_percent_on_batch), 0) AS discount_percent_on_batch,
                       COALESCE(MAX(p.batch_amount), 0) AS batch_amount,
                       COALESCE(MAX(p.is_active), b.is_active, 1) AS is_active,
                       b.created_at AS created_datetime,
                       COALESCE(u.username, CAST(b.created_by AS CHAR)) AS created_by,
                       COALESCE(uu.username, MAX(p.update_by), CAST(COALESCE(MAX(p.updated_by), b.updated_by) AS CHAR)) AS updated_by,
                       CASE
                           WHEN COALESCE(uu.username, MAX(p.update_by), CAST(COALESCE(MAX(p.updated_by), b.updated_by) AS CHAR)) IS NULL
                               THEN NULL
                           ELSE COALESCE(MAX(p.updated_datetime), MAX(p.updated_at), b.updated_at)
                       END AS updated_at
                FROM product_batch b
                LEFT JOIN product_master pm ON pm.product_id = b.product_id
                LEFT JOIN product p ON p.batch_id = b.batch_id AND COALESCE(p.is_deleted, 0) = 0
                LEFT JOIN categories c ON c.category_id = p.category_id
                LEFT JOIN brand br ON br.brand_id = p.brand_id
                LEFT JOIN supplier s ON s.supplier_id = b.supplier_id
                LEFT JOIN user_name u ON CAST(u.userid AS CHAR) = CAST(b.created_by AS CHAR)
                   OR u.username = CAST(b.created_by AS CHAR)
                LEFT JOIN user_name uu ON CAST(uu.userid AS CHAR) = CAST(COALESCE(p.updated_by, b.updated_by) AS CHAR)
                WHERE COALESCE(b.is_deleted, 0) = 0
                """);
        List params = new ArrayList();

        if (createdBy != null && !createdBy.isBlank()) {
            sql.append(" AND (u.username = ? OR CAST(b.created_by AS CHAR) = ?)");
            params.add(createdBy.trim());
            params.add(createdBy.trim());
        }
        if (productName != null && !productName.isBlank()) {
            sql.append(" AND LOWER(pm.product_name) LIKE LOWER(?)");
            params.add("%" + productName.trim() + "%");
        }
        if (batchId != null && !batchId.isBlank()) {
            sql.append(" AND LOWER(b.batch_id) LIKE LOWER(?)");
            params.add("%" + batchId.trim() + "%");
        }
        if ("daily".equalsIgnoreCase(period)) {
            sql.append(" AND DATE(b.created_at) = CURDATE()");
        } else if ("weekly".equalsIgnoreCase(period)) {
            sql.append(" AND b.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)");
        } else if ("monthly".equalsIgnoreCase(period)) {
            sql.append(" AND b.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)");
        } else {
            if (fromDate != null && !fromDate.isBlank()) {
                sql.append(" AND DATE(b.created_at) >= ?");
                params.add(fromDate.trim());
            }
            if (toDate != null && !toDate.isBlank()) {
                sql.append(" AND DATE(b.created_at) <= ?");
                params.add(toDate.trim());
            }
        }

        if (limit != null && limit > 0) {
            sql.append(" AND b.created_at = (SELECT MAX(created_at) FROM product_batch)");
        }
        sql.append("""
                 GROUP BY b.batch_id, b.product_id, pm.product_name, c.category_name, c.category_code,
                          br.brand_name, br.brand_code, s.supplier_name, b.supplier_name, b.invoice_no,
                          b.purchase_date, b.manufacturing_date, b.expiry_date, b.quantity_received,
                          b.quantity_available, b.batch_status, b.purchase_price, b.mrp, b.selling_price,
                          b.is_active, b.created_at, u.username, b.created_by, uu.username, b.updated_by, b.updated_at
                 ORDER BY b.created_at DESC, b.batch_id DESC
                """);

        List rows = new ArrayList();
        jdbcTemplate.query(sql.toString(), rs -> {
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
        }, params.toArray());

        printLog("rows count=" + rows.size());
        return rows;
    }

    @SuppressWarnings("rawtypes")
    public static Map findLastCreatedBatchSql(JdbcTemplate jdbcTemplate) {
        List rows = findBatchesSql(jdbcTemplate, null, null, null, null, null, null, 1);
        return (rows == null || rows.isEmpty()) ? Collections.emptyMap() : (Map) rows.get(0);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static List findProductsByBatchIdSql(JdbcTemplate jdbcTemplate, String batchId) {
        String sql = """
        SELECT p.product_id,
               p.batch_id,
               p.qr_code,
               p.qr_image,
               p.product_name,
               COALESCE(c.category_name, '') AS category_name,
               COALESCE(br.brand_name, '') AS brand_name,
               COALESCE(b.supplier_name, '') AS supplier_name,
               COALESCE(b.invoice_no, '') AS invoice_no,
               b.purchase_date,
               b.manufacturing_date,
               b.expiry_date,
               p.purchase_amount,
               p.profit_percent,
               p.mrp,
               p.discount_percent,
               p.sale_amount,
               p.discount_percent_on_batch,
               p.batch_amount,
               p.description,
               p.is_active,
               p.created_by,
               COALESCE(uc.username, CAST(p.created_by AS CHAR)) AS created_by_name,
               p.created_datetime,
               p.updated_by,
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
        LEFT JOIN user_name uc ON CAST(uc.userid AS CHAR) = CAST(p.created_by AS CHAR)
        LEFT JOIN user_name uu ON CAST(uu.userid AS CHAR) = CAST(p.updated_by AS CHAR)
        WHERE p.batch_id = ? AND COALESCE(p.is_deleted, 0) = 0
        ORDER BY p.qr_code ASC
        """;

        List rows = new ArrayList();
        jdbcTemplate.query(sql, rs -> {
            Map m = new LinkedHashMap();
            byte[] img = rs.getBytes("qr_image");
            String b64 = (img != null && img.length > 0)
                    ? "data:image/png;base64," + Base64.getEncoder().encodeToString(img)
                    : "";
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
        }, batchId.trim());
        return rows;
    }

    @SuppressWarnings("rawtypes")
    public static Boolean updateBatchSql(JdbcTemplate jdbcTemplate, String batchId, Map safe, Integer actorId) {
        int isActive = 0;
        int isDeleted = 1;
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());
        printLog("Update product......");
        Integer product_updated_cnt = jdbcTemplate.update("""
                        UPDATE product
                        SET is_active = ?,
                            is_deleted = ?,
                            updated_by = ?,
                            updated_at = ?
                        WHERE batch_id = ? AND is_deleted = 0
                        """,
                isActive,
                isDeleted,
                actorId,
                now,
                batchId.trim()
        );
        printLog("Update product_batch......");
        Integer product_batch_cnt = jdbcTemplate.update("""
                        UPDATE product_batch
                        SET is_active = ?,
                            is_deleted = ?,
                            updated_by = ?,
                            updated_at = ?
                        WHERE batch_id = ? AND is_deleted = 0
                        """,
                isActive,
                isDeleted,
                actorId,
                now,
                batchId.trim()
        );
        Boolean status = product_updated_cnt > 0 & product_batch_cnt > 0;
        printLog("product_status+product_batch_status: " + status);
        return status;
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

    private static BigDecimal toBigDecimal(Object val) {
        if (val == null || val.toString().isBlank()) return BigDecimal.ZERO;
        try {
            return new BigDecimal(val.toString().trim()).setScale(2, RoundingMode.HALF_UP);
        } catch (Exception e) {
            return BigDecimal.ZERO;
        }
    }

    private static Integer parseNullableInt(String val) {
        if (val == null || val.isBlank()) return null;
        try {
            return Integer.valueOf(val.trim());
        } catch (NumberFormatException ignored) {
            return null;
        }
    }

    private static String toBlankAsNull(Object val) {
        if (val == null) return null;
        String s = val.toString().trim();
        return s.isEmpty() ? null : s;
    }

    private static Long resolveSupplierIdNullable(JdbcTemplate jdbcTemplate, Object supplierNameObj) {
        String name = toBlankAsNull(supplierNameObj);
        if (name == null) return null;
        try {
            List<Long> ids = jdbcTemplate.queryForList(
                    "SELECT supplier_id FROM supplier WHERE LOWER(supplier_name) = LOWER(?) AND COALESCE(is_deleted, 0) = 0 LIMIT 1",
                    Long.class, name
            );
            return ids.isEmpty() ? null : ids.get(0);
        } catch (Exception ignored) {
            return null;
        }
    }

    private static Date toSqlDateOrNull(Object val) {
        if (val == null || val.toString().isBlank()) return null;
        String s = val.toString().trim().replace(" ", "T");
        try {
            if (s.length() >= 10) {
                return Date.valueOf(LocalDate.parse(s.substring(0, 10)));
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    @SuppressWarnings("rawtypes")
    private static boolean toBooleanFlag(Map body, String... keys) {
        if (body == null) return false;
        for (String k : keys) {
            Object v = body.get(k);
            if (v instanceof Boolean b) return b;
            if (v != null) {
                String s = v.toString().trim().toLowerCase();
                if ("true".equals(s) || "1".equals(s) || "yes".equals(s)) return true;
            }
        }
        return false;
    }

    @SuppressWarnings("rawtypes")
    private static int toIntOrDefault(Map body, int fallback, String... keys) {
        if (body == null) return fallback;
        for (String k : keys) {
            Object v = body.get(k);
            if (v != null && !v.toString().trim().isEmpty()) {
                try {
                    return Integer.parseInt(v.toString().trim());
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return fallback;
    }
}
