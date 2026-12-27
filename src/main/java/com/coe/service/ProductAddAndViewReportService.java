package com.coe.service;

import com.coe.entity.ProductAddAndViewReport;
import com.coe.util.QrCodeGenerator;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.MultiFormatWriter;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;

import static com.coe.util.Common.printLog;

@Service
public class ProductAddAndViewReportService {

    private static final AtomicLong QR_SEQ = new AtomicLong(0);
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final DateTimeFormatter TS_FMT = DateTimeFormatter.ofPattern("yyyyMMddHHmmssSSS");
    private static final int MAX_QR_RETRIES = 5;

    private final JdbcTemplate jdbcTemplate;

    public ProductAddAndViewReportService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public Map<String, Object> getAll() {
        return getAll(null, null, null, null, null);
    }

    public Map<String, Object> getAll(String batchId, String productName, String createdBy,
                                      String fromDate, String toDate) {
        return ProductAddAndViewReport.findAllProductsReportJdbc(
                jdbcTemplate, batchId, productName, createdBy, fromDate, toDate
        );
    }

    @SuppressWarnings("rawtypes")
    public Map<String, Object> getBatches(String createdBy, String productName, String batchId,
                                          String period, String fromDate, String toDate) {
        return ProductAddAndViewReport.findBatchesSql(
                jdbcTemplate, createdBy, productName, batchId, period, fromDate, toDate, null
        );
    }

    @SuppressWarnings("rawtypes")
    public Map getLastBatch() {
        Map<String, Object> res = ProductAddAndViewReport.findBatchesSql(
                jdbcTemplate, null, null, null, null, null, null, 1
        );
        Object data = res.get("data");
        if (!(data instanceof List rows) || rows.isEmpty()) {
            return Collections.emptyMap();
        }
        return (Map) rows.get(0);
    }

    @SuppressWarnings("rawtypes")
    public List getProductsByBatchId(String batchId) {
        if (batchId == null || batchId.isBlank()) return Collections.emptyList();
        return ProductAddAndViewReport.findProductsByBatchIdSql(jdbcTemplate, batchId);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @Transactional
    public ServiceResponse updateBatch(String batchId, Map body, Integer actor) {
        Boolean updated = ProductAddAndViewReport.updateBatchSql(jdbcTemplate, batchId, body, actor);
        if (Boolean.TRUE.equals(updated)) {
            return new ServiceResponse(200, Map.of("success", true, "batchId", batchId, "updated", true));
        }
        return new ServiceResponse(404, Map.of("success", false, "message", "Batch not found or not updated: " + batchId));
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public List getProductMaster(HttpServletRequest request) {
        StringBuilder sql = new StringBuilder("""
                SELECT product_id, product_name, IF(is_active = 1, 'ACTIVE', 'INACTIVE') AS status
                FROM product_master
                WHERE COALESCE(is_deleted, 0) = 0
                """);
        List params = new ArrayList();
        if (request != null) {
            String product = toStringOrNull(request.getParameter("product"));
            if (product != null) {
                sql.append(" AND LOWER(product_name) LIKE LOWER(?)");
                params.add("%" + product + "%");
            }
            String status = toStringOrNull(request.getParameter("status"));
            if ("active".equalsIgnoreCase(status)) sql.append(" AND is_active = 1");
            else if ("inactive".equalsIgnoreCase(status)) sql.append(" AND is_active = 0");
        }
        sql.append(" ORDER BY product_id DESC");

        List rows = new ArrayList();
        jdbcTemplate.query(sql.toString(), rs -> {
            Map m = new LinkedHashMap();
            m.put("productId", rs.getLong("product_id"));
            m.put("productName", rs.getString("product_name"));
            m.put("status", rs.getString("status"));
            rows.add(m);
        }, params.toArray());
        return rows;
    }

    public ProductAddAndViewReport.GeneratedQrcode generateQrcode(String productName, BigDecimal mrp, BigDecimal saleAmount) throws Exception {
        String qrId = generateUniqueQr(0);
        String generatedAt = LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm:ss"));
        BigDecimal mrpVal = mrp != null ? mrp : BigDecimal.ZERO;
        BigDecimal saleVal = saleAmount != null ? saleAmount : mrpVal;
        String safeName = (productName != null ? productName : "Product").replace("\\", "\\\\").replace("\"", "\\\"");
        String payload = String.format(
                "{\"product_id\":\"%s\",\"product_name\":\"%s\",\"mrp\":%s,\"sale_price\":%s}",
                qrId, safeName, mrpVal.stripTrailingZeros().toPlainString(), saleVal.stripTrailingZeros().toPlainString()
        );
        Map<EncodeHintType, Object> hints = new HashMap<>();
        hints.put(EncodeHintType.MARGIN, 2);
        hints.put(EncodeHintType.CHARACTER_SET, "UTF-8");
        BitMatrix matrix = new MultiFormatWriter().encode(payload, BarcodeFormat.QR_CODE, 200, 200, hints);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        MatrixToImageWriter.writeToStream(matrix, "PNG", out);
        return new ProductAddAndViewReport.GeneratedQrcode(out.toByteArray(), qrId, generatedAt);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @Transactional
    public ServiceResponse createProductsBatch(Map body, Integer actor) {
        Map safeBody = body != null ? body : Map.of();
        String name = toStringOrNull(safeBody.get("productName"));
        if (name == null) return new ServiceResponse(400, "Product Name is required.");

        int safeActor = (actor != null && actor > 0) ? actor : 1;
        int qty = Math.max(1, (int) Math.round(toDouble(safeBody.get("numberOfProduct"), toDouble(safeBody.get("stockQty"), 1.0))));
        BigDecimal purchaseAmt = bd(toDouble(safeBody.get("purchaseAmount"), 0.0));
        BigDecimal profitPct = bd(toDouble(safeBody.get("profitPercentage"), 0.0));
        BigDecimal mrp = bd(toDouble(safeBody.get("mrp"),
                purchaseAmt.add(purchaseAmt.multiply(profitPct).divide(bd(100.0), 2, RoundingMode.HALF_UP)).doubleValue()));
        BigDecimal discountPct = bd(toDouble(safeBody.get("discountPercentage"), toDouble(safeBody.get("discountPercent"), 0.0)));
        BigDecimal saleAmt = bd(toDouble(safeBody.get("saleAmount"), toDouble(safeBody.get("salePrice"),
                mrp.subtract(mrp.multiply(discountPct).divide(bd(100.0), 2, RoundingMode.HALF_UP)).max(BigDecimal.ZERO).doubleValue())));
        BigDecimal discountBatchPct = bd(toDouble(safeBody.get("discountPercentOnBatch"), toDouble(safeBody.get("discount_percent_on_batch"), 0.0)));
        BigDecimal batchAmt = (safeBody.get("batchAmount") != null || safeBody.get("batch_amount") != null)
                ? bd(toDouble(safeBody.get("batchAmount"), toDouble(safeBody.get("batch_amount"), 0.0)))
                : mrp.subtract(mrp.multiply(discountBatchPct).divide(bd(100.0), 2, RoundingMode.HALF_UP)).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        Map validationMap = new LinkedHashMap();
        validationMap.put("purchaseAmount", purchaseAmt);
        validationMap.put("profitPercentage", profitPct);
        validationMap.put("mrp", mrp);
        validationMap.put("discountPercentage", discountPct);
        validationMap.put("saleAmount", saleAmt);
        validationMap.put("discountPercentOnBatch", discountBatchPct);
        validationMap.put("batchAmount", batchAmt);

        List validationErrors = ProductAddAndViewReport.validatePriceAndDiscount(validationMap);
        if (!validationErrors.isEmpty()) {
            return new ServiceResponse(400, ProductAddAndViewReport.buildValidationErrorBody(validationErrors));
        }

        String categoryName = toStringOrNull(safeBody.get("categoryName"));
        String categoryCode = toStringOrNull(safeBody.get("categoryCode"));
        String brandName = toStringOrNull(safeBody.get("brandName"));
        String brandCode = toStringOrNull(safeBody.get("brandCode"));
        String supplierName = toStringOrNull(safeBody.get("supplierName"));
        String invoiceNo = toStringOrNull(safeBody.get("invoiceNo"));
        Date purchaseDate = parseDate(safeBody.get("purchaseDateTime"));
        Date mfgDate = parseDate(safeBody.get("manufacturingDateTime"));
        Date expDate = parseDate(safeBody.get("expiryDateTime"));
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());

        Long supplierId = findSupplierId(supplierName);
        long categoryId = resolveCategoryId(categoryName, categoryCode, safeActor);
        long brandId = resolveBrandId(brandName, brandCode, safeActor);

        List existingMaster = jdbcTemplate.queryForList(
                "SELECT product_id FROM product_master WHERE product_name = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1", name);
        if (existingMaster.isEmpty()) {
            jdbcTemplate.update("INSERT INTO product_master (product_name, is_active, is_deleted, created_by, created_at) VALUES (?, 1, 0, ?, ?)",
                    name, safeActor, now);
        } else {
            jdbcTemplate.update("UPDATE product_master SET is_active = 1, updated_by = ?, updated_at = ? WHERE product_name = ? AND COALESCE(is_deleted, 0) = 0",
                    safeActor, now, name);
        }
        Long productIdObj = jdbcTemplate.queryForObject(
                "SELECT product_id FROM product_master WHERE product_name = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1", Long.class, name);
        long productId = productIdObj != null ? productIdObj : 1L;
        BigDecimal qtyDec = BigDecimal.valueOf(qty).setScale(3, RoundingMode.HALF_UP);

        String batchId = "BATCH-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"))
                + "-" + productId + "-" + (QR_SEQ.incrementAndGet() % 1_000_000L)
                + "-" + UUID.randomUUID().toString().replace("-", "").substring(0, 6).toUpperCase();

        jdbcTemplate.update("""
                INSERT INTO product_batch (batch_id, product_id, supplier_id, supplier_name, purchase_date, manufacturing_date, expiry_date,
                                           purchase_price, mrp, selling_price, quantity_received, quantity_available, quantity_damaged,
                                           invoice_no, batch_status, is_active, is_deleted, created_by, created_at, updated_by, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0.000, ?, 'ACTIVE', 1, 0, ?, ?, NULL, NULL)
                """,
                batchId, productId, supplierId, supplierName, purchaseDate, mfgDate, expDate,
                purchaseAmt, mrp, saleAmt, qtyDec, qtyDec, invoiceNo, safeActor, now);

        List created = new ArrayList();
        for (int i = 1; i <= qty; i++) {
            ProductAddAndViewReport.QrInsertResult inserted;
            try {
                inserted = insertProductWithRetry(productId, batchId, safeActor, now, name, generateUniqueQr(i), i,
                        mrp, saleAmt, discountPct, qty, profitPct, purchaseAmt, discountBatchPct, batchAmt, categoryId, brandId);
            } catch (Exception ex) {
                return new ServiceResponse(500, Map.of("error", "QR generation/insert failed", "message", String.valueOf(ex.getMessage())));
            }
            Map row = new LinkedHashMap();
            row.put("productId", productId);
            row.put("batchId", batchId);
            row.put("qrCode", inserted.qrCode());
            row.put("productName", name);
            row.put("supplierName", supplierName);
            row.put("invoiceNo", invoiceNo);
            row.put("mrp", mrp);
            row.put("saleAmount", saleAmt);
            row.put("discountPercentOnBatch", discountBatchPct);
            row.put("batchAmount", batchAmt);
            row.put("qrImageBase64", "data:image/png;base64," + Base64.getEncoder().encodeToString(inserted.qrBytes()));
            row.put("quantity", qty);
            created.add(row);
        }
        return new ServiceResponse(200, created);
    }

    private ProductAddAndViewReport.QrInsertResult insertProductWithRetry(
            long productId, String batchId, int safeActor, Timestamp now, String name,
            String candidateQr, int itemIndex, BigDecimal mrp, BigDecimal saleAmt,
            BigDecimal discountPct, int qty, BigDecimal profitPct, BigDecimal purchaseAmt,
            BigDecimal discountBatchPct, BigDecimal batchAmt, long categoryId, long brandId
    ) throws Exception {
        String qr = candidateQr;
        for (int attempt = 1; attempt <= MAX_QR_RETRIES; attempt++) {
            byte[] qrBytes = QrCodeGenerator.generateProductQrPng(
                    qr, name, batchId, mrp.stripTrailingZeros().toPlainString(), saleAmt.stripTrailingZeros().toPlainString(), 300);
            try {
                jdbcTemplate.update("""
                        INSERT INTO product (product_id, batch_id, created_by, created_at,
                                             is_active, is_deleted, product_name, qr_code, qr_image,
                                             discount_percent, mrp, nop, profit_percent, purchase_amount, sale_amount,
                                             discount_percent_on_batch, batch_amount, category_id, brand_id)
                        VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        productId, batchId, safeActor, now, name, qr, qrBytes,
                        discountPct, mrp, qty, profitPct, purchaseAmt, saleAmt, discountBatchPct, batchAmt, categoryId, brandId);
                return new ProductAddAndViewReport.QrInsertResult(qr, qrBytes);
            } catch (DataIntegrityViolationException ex) {
                if (!isDuplicateError(ex) || attempt == MAX_QR_RETRIES) throw ex;
                printLog("Duplicate QR collision on attempt " + attempt + " for qr=" + qr + ", regenerating...");
                qr = generateUniqueQr(itemIndex);
            }
        }
        throw new IllegalStateException("Failed to insert unique QR");
    }

    @Transactional
    public ServiceResponse create(Map<String, Object> body) {
        return createProductsBatch(body, 1);
    }

    @Transactional
    public ServiceResponse update(Long id, Map<String, Object> body) {
        Map<String, Object> safeBody = body != null ? body : Map.of();
        String qrCode = toStringOrNull(safeBody.get("qrCode"));
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());
        int updated = (qrCode != null)
                ? jdbcTemplate.update("""
                        UPDATE product
                        SET product_name = COALESCE(?, product_name), mrp = COALESCE(?, mrp),
                            sale_amount = COALESCE(?, sale_amount), nop = COALESCE(?, nop),
                            updated_datetime = ?, updated_at = ?
                        WHERE qr_code = ?
                        """,
                toStringOrNull(safeBody.get("productName")),
                safeBody.get("mrp") != null ? bd(toDouble(safeBody.get("mrp"), 0.0)) : null,
                (safeBody.get("saleAmount") != null || safeBody.get("salePrice") != null)
                        ? bd(toDouble(safeBody.get("saleAmount"), toDouble(safeBody.get("salePrice"), 0.0))) : null,
                safeBody.get("nop") != null ? (int) Math.round(toDouble(safeBody.get("nop"), 1.0)) : null,
                now, now, qrCode)
                : jdbcTemplate.update("""
                        UPDATE product
                        SET product_name = COALESCE(?, product_name), updated_datetime = ?, updated_at = ?
                        WHERE product_id = ?
                        """, toStringOrNull(safeBody.get("productName")), now, now, id);
        return updated == 0
                ? new ServiceResponse(404, "Product not found: " + (qrCode != null ? qrCode : id))
                : new ServiceResponse(200, Map.of("updated", true, "rows", updated));
    }

    @Transactional
    public ServiceResponse delete(Long id) {
        int deleted = jdbcTemplate.update("DELETE FROM product WHERE product_id = ?", id);
        return deleted == 0 ? new ServiceResponse(404, "Product not found: " + id) : new ServiceResponse(200, "Deleted");
    }

    public ServiceResponse search(String type, String query) {
        String cleanQuery = query == null ? "" : query.trim();
        if (cleanQuery.isEmpty()) return new ServiceResponse(400, "Search query is required");
        String mode = type == null ? "qr" : type.trim().toLowerCase();
        if ("id".equals(mode) || "productid".equals(mode)) {
            try {
                long targetId = Long.parseLong(cleanQuery);
                List rows = jdbcTemplate.queryForList(
                        "SELECT product_id, batch_id, qr_code, product_name, mrp, sale_amount, category_id, brand_id FROM product WHERE product_id = ? AND COALESCE(is_deleted, 0) = 0",
                        targetId);
                return rows.isEmpty() ? new ServiceResponse(404, "Product not found for ID: " + targetId)
                        : new ServiceResponse(200, rows.size() == 1 ? rows.get(0) : rows);
            } catch (NumberFormatException ex) {
                return new ServiceResponse(400, "Invalid Product ID: " + cleanQuery);
            }
        }
        String sql = ("qrcode".equals(mode) || "qr".equals(mode) || "barcode".equals(mode))
                ? "SELECT product_id, batch_id, qr_code, product_name, mrp, sale_amount, category_id, brand_id FROM product WHERE LOWER(qr_code) LIKE LOWER(?) AND COALESCE(is_deleted, 0) = 0"
                : "SELECT product_id, batch_id, qr_code, product_name, mrp, sale_amount, category_id, brand_id FROM product WHERE LOWER(product_name) LIKE LOWER(?) AND COALESCE(is_deleted, 0) = 0";
        List rows = jdbcTemplate.queryForList(sql, "%" + cleanQuery + "%");
        return rows.isEmpty() ? new ServiceResponse(404, "Product not found for " + cleanQuery)
                : new ServiceResponse(200, rows.size() == 1 ? rows.get(0) : rows);
    }

    private boolean isDuplicateError(DataIntegrityViolationException ex) {
        if (ex instanceof DuplicateKeyException) return true;
        Throwable cur = ex;
        while (cur != null) {
            String msg = cur.getMessage();
            if (msg != null && (msg.contains("Duplicate entry") || msg.contains("UKobbw7tyhyrsbdoo8sltertan6"))) return true;
            cur = cur.getCause();
        }
        return false;
    }

    private String generateUniqueQr(int index) {
        long seq = QR_SEQ.incrementAndGet() % 1_000_000L;
        String ts = LocalDateTime.now().format(TS_FMT);
        String rand = UUID.randomUUID().toString().replace("-", "").substring(0, 6).toUpperCase();
        return String.format("%s%06d%03d%s%02d", ts, seq, RANDOM.nextInt(1000), rand, index);
    }

    private long resolveCategoryId(String categoryName, String categoryCode, int actorId) {
        String name = (categoryName == null || categoryName.isBlank()) ? "General" : categoryName.trim();
        List rows = jdbcTemplate.queryForList(
                "SELECT category_id FROM categories WHERE LOWER(category_name) = LOWER(?) AND COALESCE(is_deleted, 0) = 0 LIMIT 1", name);
        if (!rows.isEmpty()) return ((Number) ((Map) rows.get(0)).get("category_id")).longValue();
        String code = (categoryCode == null || categoryCode.isBlank()) ? "CAT-GEN" : categoryCode.trim();
        jdbcTemplate.update("INSERT INTO categories (category_code, category_name, is_active, is_deleted, created_by, created_at) VALUES (?, ?, 1, 0, ?, NOW())",
                code, name, actorId);
        Long id = jdbcTemplate.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
        return id != null ? id : 1L;
    }

    private long resolveBrandId(String brandName, String brandCode, int actorId) {
        String name = (brandName == null || brandName.isBlank()) ? "Generic" : brandName.trim();
        List rows = jdbcTemplate.queryForList(
                "SELECT brand_id FROM brand WHERE LOWER(brand_name) = LOWER(?) AND COALESCE(is_deleted, 0) = 0 LIMIT 1", name);
        if (!rows.isEmpty()) return ((Number) ((Map) rows.get(0)).get("brand_id")).longValue();
        String code = (brandCode == null || brandCode.isBlank()) ? "BRD-GEN" : brandCode.trim();
        jdbcTemplate.update("INSERT INTO brand (brand_code, brand_name, is_active, is_deleted, created_by, created_at) VALUES (?, ?, 1, 0, ?, NOW())",
                code, name, actorId);
        Long id = jdbcTemplate.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
        return id != null ? id : 1L;
    }

    private Long findSupplierId(String supplierName) {
        if (supplierName == null || supplierName.isBlank()) return null;
        try {
            List rows = jdbcTemplate.queryForList(
                    "SELECT supplier_id FROM supplier WHERE LOWER(supplier_name) = LOWER(?) AND COALESCE(is_deleted, 0) = 0 LIMIT 1",
                    supplierName.trim());
            if (!rows.isEmpty()) return ((Number) ((Map) rows.get(0)).get("supplier_id")).longValue();
        } catch (Exception ignored) {
        }
        return null;
    }

    private Date parseDate(Object val) {
        if (val == null) return null;
        String s = val.toString().trim();
        if (s.length() >= 10) {
            try {
                return Date.valueOf(LocalDate.parse(s.substring(0, 10)));
            } catch (Exception ignored) {
            }
        }
        return null;
    }

    private BigDecimal bd(double v) {
        return BigDecimal.valueOf(v).setScale(2, RoundingMode.HALF_UP);
    }

    private double toDouble(Object val, double fallback) {
        if (val == null) return fallback;
        try {
            String s = val.toString().trim();
            return s.isEmpty() ? fallback : Double.parseDouble(s);
        } catch (Exception e) {
            return fallback;
        }
    }

    private String toStringOrNull(Object val) {
        if (val == null) return null;
        String s = val.toString().trim();
        return s.isEmpty() ? null : s;
    }
}
