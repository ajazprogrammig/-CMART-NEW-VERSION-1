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
import java.sql.Date;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

import static com.coe.util.Common.*;

@Service
public class ProductAddAndViewReportService {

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
        if (batchId == null || batchId.isBlank()) {
            return new ServiceResponse(400, "Alert: Batch ID is missing.");
        }
        Boolean updated = ProductAddAndViewReport.updateBatchSql(jdbcTemplate, batchId, body, actor);
        if (Boolean.TRUE.equals(updated)) {
            return new ServiceResponse(200, Map.of("success", true, "batchId", batchId, "updated", true));
        }
        return new ServiceResponse(404, Map.of("success", false, "message", "Alert: Batch record was not found or could not be updated."));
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

    public ProductAddAndViewReport.GeneratedQrcode generateQrcode(Long productId,
                                                                  String productName,
                                                                  BigDecimal mrp,
                                                                  BigDecimal saleAmount) throws Exception {
        if (productId == null || productId <= 0) {
            throw new IllegalArgumentException("Alert: Product ID is missing or invalid.");
        }
        if (productName == null || productName.isBlank()) {
            throw new IllegalArgumentException("Alert: Product Name is missing.");
        }
        if (mrp == null) {
            throw new IllegalArgumentException("Alert: MRP is missing.");
        }
        if (saleAmount == null) {
            throw new IllegalArgumentException("Alert: Sale Amount is missing.");
        }

        String qrId = generateUniqueQr(productId, 0);
        String generatedAt = LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm:ss"));
        String safeName = productName.trim().replace("\\", "\\\\").replace("\"", "\\\"");

        String payload = String.format(
                "{\"product_id\":\"%s\",\"product_name\":\"%s\",\"mrp\":%s,\"sale_price\":%s}",
                qrId,
                safeName,
                mrp.stripTrailingZeros().toPlainString(),
                saleAmount.stripTrailingZeros().toPlainString()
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
        if (body == null || body.isEmpty()) {
            return new ServiceResponse(400, Map.of("message", "Alert: Product batch details are missing."));
        }
        if (actor == null || actor <= 0) {
            return new ServiceResponse(400, Map.of("message", "Alert: User account is missing or invalid."));
        }

        Integer actorExists;
        try {
            actorExists = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM user_name WHERE userid = ? AND COALESCE(is_deleted, 0) = 0",
                    Integer.class,
                    actor
            );
        } catch (org.springframework.dao.DataAccessException ex) {
            return alertDbFailure(500, "Failed to verify user account.", ex);
        }
        if (actorExists == null || actorExists == 0) {
            return new ServiceResponse(400, Map.of("message", "Alert: User account does not exist: " + actor));
        }

        String[] requiredKeys = {
                "productName",
                "numberOfProduct",
                "purchaseAmount",
                "profitPercentage",
                "mrp",
                "discountPercentage",
                "saleAmount",
                "discountPercentOnBatch",
                "batchAmount",
                "categoryName",
                "categoryCode",
                "brandName",
                "brandCode",
                "supplierName"
        };
        for (String key : requiredKeys) {
            if (!body.containsKey(key) || body.get(key) == null) {
                return new ServiceResponse(400, Map.of("message", "Alert: Missing required field '" + key + "'."));
            }
        }

        String name = toStringOrNull(body.get("productName"));
        if (name == null) {
            return new ServiceResponse(400, Map.of("message", "Alert: Product Name is missing."));
        }

        int maxBatchSize = GetMaxBatchSize();
        Integer qty = toIntRequired(body.get("numberOfProduct"));
        if (qty == null) {
            return new ServiceResponse(400, Map.of("message", "Alert: Number of Products is required."));
        }
        if (qty <= 0) {
            return new ServiceResponse(400, Map.of("message", "Alert: Number of Products must be greater than 0."));
        }
        if (qty > maxBatchSize) {
            return new ServiceResponse(400, Map.of("message", "Alert: Number of Products cannot exceed " + maxBatchSize + "."));
        }

        BigDecimal purchaseAmt = bdRequired(body.get("purchaseAmount"));
        if (purchaseAmt == null) {
            return new ServiceResponse(400, Map.of("message", "Alert: Purchase Amount is missing."));
        }

        BigDecimal profitPct = bdRequired(body.get("profitPercentage"));
        if (profitPct == null) {
            return new ServiceResponse(400, Map.of("message", "Alert: Profit Percentage is missing."));
        }

        BigDecimal mrp = bdRequired(body.get("mrp"));
        if (mrp == null) {
            return new ServiceResponse(400, Map.of("message", "Alert: MRP is missing."));
        }

        BigDecimal discountPct = bdRequired(body.get("discountPercentage"));
        if (discountPct == null) {
            return new ServiceResponse(400, Map.of("message", "Alert: Discount Percentage is missing."));
        }

        BigDecimal saleAmt = bdRequired(body.get("saleAmount"));
        if (saleAmt == null) {
            return new ServiceResponse(400, Map.of("message", "Alert: Sale Amount is missing."));
        }

        BigDecimal discountBatchPct = bdRequired(body.get("discountPercentOnBatch"));
        if (discountBatchPct == null) {
            return new ServiceResponse(400, Map.of("message", "Alert: Batch Discount Percentage is missing."));
        }

        BigDecimal batchAmt = bdRequired(body.get("batchAmount"));
        if (batchAmt == null) {
            return new ServiceResponse(400, Map.of("message", "Alert: Batch Amount is missing."));
        }

        Map validationMap = new LinkedHashMap();
        validationMap.put("purchaseAmount", purchaseAmt);
        validationMap.put("profitPercentage", profitPct);
        validationMap.put("mrp", mrp);
        validationMap.put("discountPercentage", discountPct);
        validationMap.put("saleAmount", saleAmt);
        validationMap.put("discountPercentOnBatch", discountBatchPct);
        validationMap.put("batchAmount", batchAmt);

        List validationErrors = ProductAddAndViewReport.validatePriceAndDiscount(validationMap);
        if (validationErrors != null && !validationErrors.isEmpty()) {
            return new ServiceResponse(400, ProductAddAndViewReport.buildValidationErrorBody(validationErrors));
        }

        String categoryName = toStringOrNull(body.get("categoryName"));
        if (categoryName == null) {
            return new ServiceResponse(400, Map.of("message", "Alert: Category Name is missing."));
        }
        String categoryCode = toStringOrNull(body.get("categoryCode"));
        if (categoryCode == null) {
            return new ServiceResponse(400, Map.of("message", "Alert: Category Code is missing."));
        }

        String brandName = toStringOrNull(body.get("brandName"));
        if (brandName == null) {
            return new ServiceResponse(400, Map.of("message", "Alert: Brand Name is missing."));
        }
        String brandCode = toStringOrNull(body.get("brandCode"));
        if (brandCode == null) {
            return new ServiceResponse(400, Map.of("message", "Alert: Brand Code is missing."));
        }

        String supplierName = toStringOrNull(body.get("supplierName"));
        if (supplierName == null) {
            return new ServiceResponse(400, Map.of("message", "Alert: Supplier Name is missing."));
        }

        Long supplierId;
        Integer supplierExists;
        try {
            supplierId = findSupplierId(supplierName);
            if (supplierId == null || supplierId <= 0) {
                return new ServiceResponse(400, Map.of("message", "Alert: Supplier does not exist: " + supplierName));
            }
            supplierExists = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM supplier WHERE supplier_id = ? AND COALESCE(is_deleted, 0) = 0",
                    Integer.class,
                    supplierId
            );
        } catch (org.springframework.dao.DataAccessException ex) {
            return alertDbFailure(500, "Failed to validate supplier.", ex);
        }
        if (supplierExists == null || supplierExists == 0) {
            return new ServiceResponse(400, Map.of("message", "Alert: Supplier ID does not exist: " + supplierId));
        }

        long categoryId;
        Integer categoryExists;
        try {
            categoryId = resolveCategoryId(categoryName, categoryCode, actor);
            if (categoryId <= 0) {
                return new ServiceResponse(400, Map.of("message", "Alert: Invalid Category ID for " + categoryName));
            }
            categoryExists = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM categories WHERE category_id = ? AND COALESCE(is_deleted, 0) = 0",
                    Integer.class,
                    categoryId
            );
        } catch (org.springframework.dao.DataAccessException ex) {
            return rollbackAndAlert(500, "Failed to validate category.", ex);
        }
        if (categoryExists == null || categoryExists == 0) {
            return rollbackAndAlert(400, "Category ID does not exist: " + categoryId, null);
        }

        long brandId;
        Integer brandExists;
        try {
            brandId = resolveBrandId(brandName, brandCode, actor);
            if (brandId <= 0) {
                return new ServiceResponse(400, Map.of("message", "Alert: Invalid Brand ID for " + brandName));
            }
            brandExists = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM brand WHERE brand_id = ? AND COALESCE(is_deleted, 0) = 0",
                    Integer.class,
                    brandId
            );
        } catch (org.springframework.dao.DataAccessException ex) {
            return rollbackAndAlert(500, "Failed to validate brand.", ex);
        }
        if (brandExists == null || brandExists == 0) {
            return rollbackAndAlert(400, "Brand ID does not exist: " + brandId, null);
        }

        String invoiceNo = body.containsKey("invoiceNo") ? toStringOrNull(body.get("invoiceNo")) : null;
        Date purchaseDate = null;
        Date mfgDate = null;
        Date expDate = null;
        try {
            if (body.containsKey("purchaseDateTime") && body.get("purchaseDateTime") != null) {
                purchaseDate = parseDate(body.get("purchaseDateTime"));
            }
            if (body.containsKey("manufacturingDateTime") && body.get("manufacturingDateTime") != null) {
                mfgDate = parseDate(body.get("manufacturingDateTime"));
            }
            if (body.containsKey("expiryDateTime") && body.get("expiryDateTime") != null) {
                expDate = parseDate(body.get("expiryDateTime"));
            }
        } catch (Exception ex) {
            return rollbackAndAlert(400, "Invalid date format in batch request.", ex);
        }
        if (mfgDate != null && expDate != null && expDate.before(mfgDate)) {
            return rollbackAndAlert(400, "Expiry date cannot be earlier than manufacturing date.", null);
        }

        Timestamp now = Timestamp.valueOf(LocalDateTime.now());
        Long productId;
        try {
            List existingMaster = jdbcTemplate.queryForList(
                    "SELECT product_id FROM product_master WHERE product_name = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1",
                    name
            );
            if (existingMaster.isEmpty()) {
                jdbcTemplate.update(
                        "INSERT INTO product_master (product_name, is_active, is_deleted, created_by, created_at) VALUES (?, 1, 0, ?, ?)",
                        name, actor, now
                );
            } else {
                jdbcTemplate.update(
                        "UPDATE product_master SET is_active = 1, updated_by = ?, updated_at = ? WHERE product_name = ? AND COALESCE(is_deleted, 0) = 0",
                        actor, now, name
                );
            }

            productId = jdbcTemplate.queryForObject(
                    "SELECT product_id FROM product_master WHERE product_name = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1",
                    Long.class,
                    name
            );
            if (productId == null || productId <= 0) {
                return rollbackAndAlert(500, "Unable to resolve Product ID after saving product.", null);
            }
            Integer productExists = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM product_master WHERE product_id = ? AND COALESCE(is_deleted, 0) = 0",
                    Integer.class,
                    productId
            );
            if (productExists == null || productExists == 0) {
                return rollbackAndAlert(400, "Product ID does not exist: " + productId, null);
            }
        } catch (org.springframework.dao.DataIntegrityViolationException ex) {
            return rollbackAndAlert(409, "Product master constraint conflict for '" + name + "'.", ex);
        } catch (org.springframework.dao.DataAccessException ex) {
            return rollbackAndAlert(500, "Failed to save product master.", ex);
        }

        BigDecimal qtyDec = BigDecimal.valueOf(qty).setScale(3, RoundingMode.HALF_UP);

        String batchId = null;
        boolean batchInserted = false;
        final int maxBatchAttempts = 12;
        for (int attempt = 1; attempt <= maxBatchAttempts; attempt++) {
            String tsPart = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyMMddHHmmssSSS"));
            String randPart = UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
            String candidateId = "B" + tsPart + "-" + productId + "-" + randPart + "-" + attempt;
            if (candidateId.length() > 50) {
                candidateId = candidateId.substring(0, 50);
            }

            try {
                Integer existingBatch = jdbcTemplate.queryForObject(
                        "SELECT COUNT(*) FROM product_batch WHERE batch_id = ?",
                        Integer.class,
                        candidateId
                );
                if (existingBatch != null && existingBatch > 0) {
                    continue;
                }

                int insertedCount = jdbcTemplate.update("""
                    INSERT INTO product_batch (batch_id, product_id, supplier_id, supplier_name, purchase_date, manufacturing_date, expiry_date,
                                               purchase_price, mrp, selling_price, quantity_received, quantity_available, quantity_damaged,
                                               invoice_no, batch_status, is_active, is_deleted, created_by, created_at, updated_by, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0.000, ?, 'ACTIVE', 1, 0, ?, ?, NULL, NULL)
                    """,
                        candidateId, productId, supplierId, supplierName, purchaseDate, mfgDate, expDate,
                        purchaseAmt, mrp, saleAmt, qtyDec, qtyDec, invoiceNo, actor, now);
                if (insertedCount == 1) {
                    batchId = candidateId;
                    batchInserted = true;
                    break;
                }
            } catch (org.springframework.dao.DuplicateKeyException dupEx) {
                if (attempt == maxBatchAttempts) {
                    return rollbackAndAlert(409, "Duplicate batch ID after " + maxBatchAttempts + " retries.", dupEx);
                }
            } catch (org.springframework.dao.DataIntegrityViolationException fkEx) {
                return rollbackAndAlert(400, "Invalid foreign key or data while inserting product batch.", fkEx);
            } catch (org.springframework.dao.DataAccessException ex) {
                return rollbackAndAlert(500, "Failed to insert product batch.", ex);
            }
        }

        if (!batchInserted || batchId == null) {
            return rollbackAndAlert(409, "Could not generate a unique batch ID after retries.", null);
        }

        List created = new ArrayList();
        for (int i = 1; i <= qty; i++) {
            ProductAddAndViewReport.QrInsertResult inserted;
            try {
                inserted = insertProductWithRetry(
                        productId, batchId, actor, now, name, generateUniqueQr(productId, i), i,
                        mrp, saleAmt, discountPct, qty, profitPct, purchaseAmt, discountBatchPct, batchAmt,
                        categoryId, brandId
                );
            } catch (org.springframework.dao.DataIntegrityViolationException ex) {
                return rollbackAndAlert(409, "Duplicate or invalid QR product row at item #" + i + ".", ex);
            } catch (Exception ex) {
                return rollbackAndAlert(500, "QR code generation or save failed at item #" + i + ".", ex);
            }

            if (inserted == null || inserted.qrCode() == null || inserted.qrBytes() == null || inserted.qrBytes().length == 0) {
                return rollbackAndAlert(500, "Generated QR product data is incomplete for item #" + i + ".", null);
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

    private ServiceResponse rollbackAndAlert(int status, String detail, Throwable ex) {
        try {
            org.springframework.transaction.interceptor.TransactionAspectSupport
                    .currentTransactionStatus()
                    .setRollbackOnly();
        } catch (Exception ignored) {
            // No active transaction status (e.g., direct non-proxy call)
        }
        return alertDbFailure(status, detail, ex);
    }

    private ServiceResponse alertDbFailure(int status, String detail, Throwable ex) {
        String rootMsg = (ex == null) ? "" : rootCauseMessage(ex);
        String message = rootMsg.isEmpty()
                ? "Alert: " + detail
                : "Alert: " + detail + " (" + rootMsg + ")";
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("error", "Alert");
        payload.put("message", message);
        return new ServiceResponse(status, payload);
    }

    private static String rootCauseMessage(Throwable ex) {
        Throwable cur = ex;
        while (cur.getCause() != null && cur.getCause() != cur) {
            cur = cur.getCause();
        }
        String msg = cur.getMessage();
        if (msg == null || msg.isBlank()) {
            return cur.getClass().getSimpleName();
        }
        String compact = msg.replaceAll("\\s+", " ").trim();
        return compact.length() > 180 ? compact.substring(0, 180) + "..." : compact;
    }



    private ProductAddAndViewReport.QrInsertResult insertProductWithRetry(
            long productId, String batchId, int actor, Timestamp now, String name,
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
                        productId, batchId, actor, now, name, qr, qrBytes,
                        discountPct, mrp, qty, profitPct, purchaseAmt, saleAmt, discountBatchPct, batchAmt, categoryId, brandId);
                return new ProductAddAndViewReport.QrInsertResult(qr, qrBytes);
            } catch (DataIntegrityViolationException ex) {
                if (!isDuplicateError(ex) || attempt == MAX_QR_RETRIES) throw ex;
                printLog("Duplicate QR collision on attempt " + attempt + " for qr=" + qr + ", regenerating...");
                qr = generateUniqueQr(productId, itemIndex);
            }
        }
        throw new IllegalStateException("Alert: Unable to generate a unique QR code.");
    }

    @Transactional
    public ServiceResponse create(Map<String, Object> body, Integer actorId) {
        return createProductsBatch(body, actorId);
    }

    @Transactional
    public ServiceResponse update(Long id, Map<String, Object> body) {
        if (body == null || body.isEmpty()) {
            return new ServiceResponse(400, "Alert: Update details are missing.");
        }
        String qrCode = toStringOrNull(body.get("qrCode"));
        if (qrCode == null && (id == null || id <= 0)) {
            return new ServiceResponse(400, "Alert: Product ID or QR Code is missing.");
        }

        Timestamp now = Timestamp.valueOf(LocalDateTime.now());
        int updated = (qrCode != null)
                ? jdbcTemplate.update("""
                        UPDATE product
                        SET product_name = COALESCE(?, product_name),
                            mrp = COALESCE(?, mrp),
                            sale_amount = COALESCE(?, sale_amount),
                            nop = COALESCE(?, nop),
                            updated_datetime = ?, updated_at = ?
                        WHERE qr_code = ?
                        """,
                toStringOrNull(body.get("productName")),
                bdRequired(body.get("mrp")),
                bdRequired(body.get("saleAmount") != null ? body.get("saleAmount") : body.get("salePrice")),
                toIntRequired(body.get("nop")),
                now, now, qrCode)
                : jdbcTemplate.update("""
                        UPDATE product
                        SET product_name = COALESCE(?, product_name),
                            updated_datetime = ?, updated_at = ?
                        WHERE product_id = ?
                        """, toStringOrNull(body.get("productName")), now, now, id);
        return updated == 0
                ? new ServiceResponse(404, "Alert: Product record was not found.")
                : new ServiceResponse(200, Map.of("updated", true, "rows", updated));
    }

    @Transactional
    public ServiceResponse delete(Long id) {
        if (id == null || id <= 0) {
            return new ServiceResponse(400, "Alert: Product ID is missing or invalid.");
        }
        int deleted = jdbcTemplate.update("DELETE FROM product WHERE product_id = ?", id);
        return deleted == 0 ? new ServiceResponse(404, "Alert: Product record was not found.") : new ServiceResponse(200, "Deleted");
    }

    public ServiceResponse search(String type, String query) {
        String cleanQuery = query == null ? "" : query.trim();
        if (cleanQuery.isEmpty()) return new ServiceResponse(400, "Alert: Search value is missing.");
        String mode = type == null ? "qr" : type.trim().toLowerCase();
        if ("id".equals(mode) || "productid".equals(mode)) {
            try {
                long targetId = Long.parseLong(cleanQuery);
                List rows = jdbcTemplate.queryForList(
                        "SELECT product_id, batch_id, qr_code, product_name, mrp, sale_amount, category_id, brand_id FROM product WHERE product_id = ? AND COALESCE(is_deleted, 0) = 0",
                        targetId);
                return rows.isEmpty() ? new ServiceResponse(404, "Alert: Product was not found for the given ID.")
                        : new ServiceResponse(200, rows.size() == 1 ? rows.get(0) : rows);
            } catch (NumberFormatException ex) {
                return new ServiceResponse(400, "Alert: Product ID is invalid.");
            }
        }
        String sql = ("qrcode".equals(mode) || "qr".equals(mode) || "barcode".equals(mode))
                ? "SELECT product_id, batch_id, qr_code, product_name, mrp, sale_amount, category_id, brand_id FROM product WHERE LOWER(qr_code) LIKE LOWER(?) AND COALESCE(is_deleted, 0) = 0"
                : "SELECT product_id, batch_id, qr_code, product_name, mrp, sale_amount, category_id, brand_id FROM product WHERE LOWER(product_name) LIKE LOWER(?) AND COALESCE(is_deleted, 0) = 0";
        List rows = jdbcTemplate.queryForList(sql, "%" + cleanQuery + "%");
        return rows.isEmpty() ? new ServiceResponse(404, "Alert: Matching product was not found.")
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

    private String generateUniqueQr(long productId, int index) {
        String datePart = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyMMdd"));
        String rand = UUID.randomUUID().toString().replace("-", "").substring(0, 3).toUpperCase();
        return String.format("Q%d-%s-%04d-%s", productId, datePart, index, rand);
    }

    private long resolveCategoryId(String categoryName, String categoryCode, int actorId) {
        List rows = jdbcTemplate.queryForList(
                "SELECT category_id FROM categories WHERE LOWER(category_name) = LOWER(?) AND COALESCE(is_deleted, 0) = 0 LIMIT 1",
                categoryName.trim());
        if (!rows.isEmpty()) return ((Number) ((Map) rows.get(0)).get("category_id")).longValue();
        jdbcTemplate.update("INSERT INTO categories (category_code, category_name, is_active, is_deleted, created_by, created_at) VALUES (?, ?, 1, 0, ?, NOW())",
                categoryCode.trim(), categoryName.trim(), actorId);
        Long id = jdbcTemplate.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
        if (id == null || id <= 0) {
            throw new IllegalStateException("Alert: Unable to create Category record.");
        }
        return id;
    }

    private long resolveBrandId(String brandName, String brandCode, int actorId) {
        List rows = jdbcTemplate.queryForList(
                "SELECT brand_id FROM brand WHERE LOWER(brand_name) = LOWER(?) AND COALESCE(is_deleted, 0) = 0 LIMIT 1",
                brandName.trim());
        if (!rows.isEmpty()) return ((Number) ((Map) rows.get(0)).get("brand_id")).longValue();
        jdbcTemplate.update("INSERT INTO brand (brand_code, brand_name, is_active, is_deleted, created_by, created_at) VALUES (?, ?, 1, 0, ?, NOW())",
                brandCode.trim(), brandName.trim(), actorId);
        Long id = jdbcTemplate.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
        if (id == null || id <= 0) {
            throw new IllegalStateException("Alert: Unable to create Brand record.");
        }
        return id;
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

    private BigDecimal bdRequired(Object val) {
        if (val == null) return null;
        if (val instanceof BigDecimal b) return b.setScale(2, RoundingMode.HALF_UP);
        if (val instanceof Number n) return BigDecimal.valueOf(n.doubleValue()).setScale(2, RoundingMode.HALF_UP);
        try {
            String s = val.toString().trim();
            if (s.isEmpty()) return null;
            return new BigDecimal(s).setScale(2, RoundingMode.HALF_UP);
        } catch (Exception e) {
            return null;
        }
    }

    private Integer toIntRequired(Object val) {
        if (val == null) return null;
        if (val instanceof Number n) return n.intValue();
        try {
            String s = val.toString().trim();
            return s.isEmpty() ? null : Integer.parseInt(s);
        } catch (Exception e) {
            return null;
        }
    }

    private String toStringOrNull(Object val) {
        if (val == null) return null;
        String s = val.toString().trim();
        return s.isEmpty() ? null : s;
    }
}