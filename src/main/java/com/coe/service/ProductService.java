package com.coe.service;

import com.coe.util.QrCodeGenerator;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;

@Service
public class ProductService {

    private static final AtomicLong QR_SEQ = new AtomicLong(0);
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final DateTimeFormatter TS_FMT = DateTimeFormatter.ofPattern("yyyyMMddHHmmssSSS");
    private static final int MAX_QR_RETRIES = 5;

    private final JdbcTemplate jdbcTemplate;

    public ProductService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List getAll() {
        return jdbcTemplate.queryForList("""
                SELECT product_id, batch_id, qr_code, product_name, nop,
                       purchase_amount, profit_percent, mrp, discount_percent,
                       sale_amount, discount_percent_on_batch, batch_amount,
                       category_id, brand_id, description, is_active, is_deleted,
                       created_by, created_datetime, update_by, updated_datetime
                FROM product
                WHERE COALESCE(is_deleted, 0) = 0
                ORDER BY created_at DESC
                """);
    }

    @Transactional
    public ServiceResponse create(Map<String, Object> body) {
        Map<String, Object> safeBody = body != null ? body : Map.of();
        String name = toStringOrNull(safeBody.get("productName"));
        if (name == null) {
            return new ServiceResponse(400, "Product name is required");
        }

        long productId = toLong(safeBody.get("productId"), 1L);
        String batchId = Objects.toString(safeBody.get("batchId"), "BATCH-DEFAULT");
        long categoryId = toLong(safeBody.get("categoryId"), 1L);
        long brandId = toLong(safeBody.get("brandId"), 1L);

        int qtyCount = Math.max(1, (int) Math.round(toDouble(
                safeBody.get("numberOfProduct"),
                toDouble(safeBody.get("stockQty"), toDouble(safeBody.get("nop"), 1.0))
        )));

        BigDecimal purchaseAmt = bd(toDouble(safeBody.get("purchaseAmount"), 0.0));
        BigDecimal profitPct = bd(toDouble(safeBody.get("profitPercentage"), 0.0));
        BigDecimal mrp = bd(toDouble(
                safeBody.get("mrp"),
                purchaseAmt.add(purchaseAmt.multiply(profitPct).divide(bd(100.0), 2, RoundingMode.HALF_UP)).doubleValue()
        ));
        BigDecimal discountPct = bd(toDouble(safeBody.get("discountPercentage"), 0.0));
        BigDecimal saleAmt = bd(toDouble(
                safeBody.get("saleAmount"),
                toDouble(safeBody.get("salePrice"),
                        mrp.subtract(mrp.multiply(discountPct).divide(bd(100.0), 2, RoundingMode.HALF_UP)).max(BigDecimal.ZERO).doubleValue())
        ));
        BigDecimal discountBatchPct = bd(toDouble(safeBody.get("discountPercentOnBatch"), 0.0));
        BigDecimal batchAmt = bd(toDouble(safeBody.get("batchAmount"), saleAmt.doubleValue()));
        String description = toStringOrNull(safeBody.get("description"));
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());

        String customQr = toStringOrNull(safeBody.get("qrCode"));
        List createdList = new ArrayList<>();

        for (int i = 1; i <= qtyCount; i++) {
            String initialQr = (qtyCount == 1 && customQr != null) ? customQr : generateUniqueQr(i);
            try {
                Map<String, Object> saved = insertProductWithRetry(
                        productId, batchId, name, description, initialQr, i, qtyCount,
                        purchaseAmt, profitPct, mrp, discountPct, saleAmt,
                        discountBatchPct, batchAmt, categoryId, brandId, now
                );
                createdList.add(saved);
            } catch (Exception ex) {
                return new ServiceResponse(500, Map.of(
                        "error", "Product insert failed",
                        "message", ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName()
                ));
            }
        }
        return new ServiceResponse(200, createdList);
    }

    private Map<String, Object> insertProductWithRetry(
            long productId, String batchId, String name, String description,
            String initialQr, int idx, int qtyCount,
            BigDecimal purchaseAmt, BigDecimal profitPct, BigDecimal mrp,
            BigDecimal discountPct, BigDecimal saleAmt, BigDecimal discountBatchPct,
            BigDecimal batchAmt, long categoryId, long brandId, Timestamp now
    ) throws Exception {
        String qr = initialQr;
        for (int attempt = 1; attempt <= MAX_QR_RETRIES; attempt++) {
            byte[] qrBytes = QrCodeGenerator.generateProductQrPng(
                    qr, name, batchId,
                    mrp.stripTrailingZeros().toPlainString(),
                    saleAmt.stripTrailingZeros().toPlainString(),
                    300
            );
            try {
                jdbcTemplate.update("""
                        INSERT INTO product (
                            product_id, batch_id, created_datetime, product_name, qr_code, qr_image,
                            nop, purchase_amount, profit_percent, mrp, discount_percent, sale_amount,
                            discount_percent_on_batch, batch_amount, category_id, brand_id,
                            description, is_active, is_deleted, created_by, created_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 1, ?)
                        """,
                        productId, batchId, now, name, qr, qrBytes,
                        qtyCount, purchaseAmt, profitPct, mrp, discountPct, saleAmt,
                        discountBatchPct, batchAmt, categoryId, brandId, description, now
                );

                Map<String, Object> row = new LinkedHashMap<>();
                row.put("productId", productId);
                row.put("batchId", batchId);
                row.put("qrCode", qr);
                row.put("productName", name);
                row.put("nop", qtyCount);
                row.put("mrp", mrp);
                row.put("saleAmount", saleAmt);
                row.put("batchAmount", batchAmt);
                row.put("categoryId", categoryId);
                row.put("brandId", brandId);
                row.put("qrImageBase64", "data:image/png;base64," + Base64.getEncoder().encodeToString(qrBytes));
                return row;
            } catch (DataIntegrityViolationException ex) {
                if (!isDuplicateError(ex) || attempt == MAX_QR_RETRIES) {
                    throw ex;
                }
                qr = generateUniqueQr(idx);
            }
        }
        throw new IllegalStateException("Could not generate unique QR code");
    }

    @Transactional
    public ServiceResponse update(Long id, Map<String, Object> body) {
        Map<String, Object> safeBody = body != null ? body : Map.of();
        String qrCode = toStringOrNull(safeBody.get("qrCode"));
        int updated;
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());

        if (qrCode != null) {
            updated = jdbcTemplate.update("""
                    UPDATE product
                    SET product_name = COALESCE(?, product_name),
                        mrp = COALESCE(?, mrp),
                        sale_amount = COALESCE(?, sale_amount),
                        nop = COALESCE(?, nop),
                        updated_datetime = ?,
                        updated_at = ?
                    WHERE qr_code = ?
                    """,
                    toStringOrNull(safeBody.get("productName")),
                    safeBody.get("mrp") != null ? bd(toDouble(safeBody.get("mrp"), 0.0)) : null,
                    (safeBody.get("saleAmount") != null || safeBody.get("salePrice") != null)
                            ? bd(toDouble(safeBody.get("saleAmount"), toDouble(safeBody.get("salePrice"), 0.0))) : null,
                    safeBody.get("nop") != null ? (int) Math.round(toDouble(safeBody.get("nop"), 1.0)) : null,
                    now, now, qrCode
            );
        } else {
            updated = jdbcTemplate.update("""
                    UPDATE product
                    SET product_name = COALESCE(?, product_name),
                        updated_datetime = ?,
                        updated_at = ?
                    WHERE product_id = ?
                    """,
                    toStringOrNull(safeBody.get("productName")),
                    now, now, id
            );
        }
        if (updated == 0) {
            return new ServiceResponse(404, "Product not found: " + (qrCode != null ? qrCode : id));
        }
        return new ServiceResponse(200, Map.of("updated", true, "rows", updated));
    }

    @Transactional
    public ServiceResponse delete(Long id) {
        int deleted = jdbcTemplate.update("DELETE FROM product WHERE product_id = ?", id);
        if (deleted == 0) {
            return new ServiceResponse(404, "Product not found: " + id);
        }
        return new ServiceResponse(200, "Deleted");
    }

    public ServiceResponse search(String type, String query) {
        String cleanQuery = query == null ? "" : query.trim();
        if (cleanQuery.isEmpty()) {
            return new ServiceResponse(400, "Search query is required");
        }

        String mode = type == null ? "qr" : type.trim().toLowerCase();
        if ("id".equals(mode) || "productid".equals(mode)) {
            try {
                long targetId = Long.parseLong(cleanQuery);
                List rows = jdbcTemplate.queryForList(
                        "SELECT product_id, batch_id, qr_code, product_name, mrp, sale_amount, category_id, brand_id FROM product WHERE product_id = ? AND COALESCE(is_deleted, 0) = 0",
                        targetId
                );
                return rows.isEmpty()
                        ? new ServiceResponse(404, "Product not found for ID: " + targetId)
                        : new ServiceResponse(200, rows.size() == 1 ? rows.get(0) : rows);
            } catch (NumberFormatException ex) {
                return new ServiceResponse(400, "Invalid Product ID: " + cleanQuery);
            }
        }

        String sql = ("qrcode".equals(mode) || "qr".equals(mode) || "barcode".equals(mode))
                ? "SELECT product_id, batch_id, qr_code, product_name, mrp, sale_amount, category_id, brand_id FROM product WHERE LOWER(qr_code) LIKE LOWER(?) AND COALESCE(is_deleted, 0) = 0"
                : "SELECT product_id, batch_id, qr_code, product_name, mrp, sale_amount, category_id, brand_id FROM product WHERE LOWER(product_name) LIKE LOWER(?) AND COALESCE(is_deleted, 0) = 0";

        List rows = jdbcTemplate.queryForList(sql, "%" + cleanQuery + "%");
        return rows.isEmpty()
                ? new ServiceResponse(404, "Product not found for " + cleanQuery)
                : new ServiceResponse(200, rows.size() == 1 ? rows.get(0) : rows);
    }

    private boolean isDuplicateError(DataIntegrityViolationException ex) {
        if (ex instanceof DuplicateKeyException) return true;
        Throwable cur = ex;
        while (cur != null) {
            String msg = cur.getMessage();
            if (msg != null && (msg.contains("Duplicate entry") || msg.contains("UKobbw7tyhyrsbdoo8sltertan6"))) {
                return true;
            }
            cur = cur.getCause();
        }
        return false;
    }

    private String generateUniqueQr(int index) {
        long seq = QR_SEQ.incrementAndGet() % 1_000_000L;
        String ts = LocalDateTime.now().format(TS_FMT);
        String rand = UUID.randomUUID().toString().replace("-", "").substring(0, 6).toUpperCase();
        int n = RANDOM.nextInt(1000);
        return String.format("%s%06d%03d%s%02d", ts, seq, n, rand, index);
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

    private long toLong(Object val, long fallback) {
        if (val == null) return fallback;
        try {
            String s = val.toString().trim();
            return s.isEmpty() ? fallback : Long.parseLong(s);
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