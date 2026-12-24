package com.coe.service;

import com.coe.entity.Qrcode;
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
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

import static com.coe.util.Common.printLog;

@Service
public class QrcodeService {

    private static final AtomicLong QR_SEQ = new AtomicLong(0);
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final DateTimeFormatter QR_TS_FMT = DateTimeFormatter.ofPattern("yyyyMMddHHmmssSSS");
    private static final int MAX_QR_RETRIES = 5;

    private final JdbcTemplate jdbcTemplate;

    private volatile Map latestScannedWebItem = null;

    public QrcodeService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    private String generateUniqueQrCode(int itemIndex) {
        long seq = QR_SEQ.incrementAndGet() % 1_000_000L;
        String ts = LocalDateTime.now().format(QR_TS_FMT);
        int randNum = SECURE_RANDOM.nextInt(1_000_000);
        String shortUuid = UUID.randomUUID().toString().replace("-", "").substring(0, 6).toUpperCase();
        return String.format("%s%06d%06d%s%03d", ts, seq, randNum, shortUuid, itemIndex);
    }

    private String generateUniqueBatchId(long productId) {
        long seq = QR_SEQ.incrementAndGet() % 1_000_000L;
        String ts = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"));
        String shortUuid = UUID.randomUUID().toString().replace("-", "").substring(0, 6).toUpperCase();
        return "BATCH-" + ts + "-" + productId + "-" + seq + "-" + shortUuid;
    }

    private boolean isDuplicateQrError(DataIntegrityViolationException ex) {
        if (ex instanceof DuplicateKeyException) {
            return true;
        }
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

    public GeneratedQrcode generateQrcode(String productName, BigDecimal mrp, BigDecimal saleAmount) throws Exception {
        LocalDateTime now = LocalDateTime.now();
        String qrId = generateUniqueQrCode(0);
        String generatedAt = now.format(DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm:ss"));

        BigDecimal mrpVal = mrp != null ? mrp : BigDecimal.ZERO;
        BigDecimal saleVal = saleAmount != null ? saleAmount : mrpVal;
        String safeName = escapeJson(productName != null ? productName : "Product");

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

        return new GeneratedQrcode(out.toByteArray(), qrId, generatedAt);
    }

    @SuppressWarnings("rawtypes")
    public List getBatches(String createdBy, String productName, String batchId,
                           String period, String fromDate, String toDate) {
        return Qrcode.findBatchesSql(
                jdbcTemplate, createdBy, productName, batchId, period, fromDate, toDate, 12
        );
    }

    @SuppressWarnings("rawtypes")
    public Map getLastBatch() {
        List rows = Qrcode.findBatchesSql(
                jdbcTemplate, null, null, null, null, null, null, 1
        );
        return (rows == null || rows.isEmpty()) ? Collections.emptyMap() : (Map) rows.get(0);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @Transactional
    public ServiceResponse updateBatch(String batchId, Map body, Integer actor) {
        Boolean is_updated = Qrcode.updateBatchSql(jdbcTemplate, batchId, body, actor);
        if (is_updated) {
            printLog("Updated !!!");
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
            String product = toStr(request.getParameter("product"));
            if (product != null) {
                sql.append(" AND LOWER(product_name) LIKE LOWER(?)");
                params.add("%" + product + "%");
            }
            String status = toStr(request.getParameter("status"));
            if ("active".equalsIgnoreCase(status)) {
                sql.append(" AND is_active = 1");
            } else if ("inactive".equalsIgnoreCase(status)) {
                sql.append(" AND is_active = 0");
            }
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

    @SuppressWarnings({"rawtypes", "unchecked"})
    @Transactional
    public ServiceResponse createProductsBatch(Map body, Integer actor) {
        Map safeBody = body != null ? body : Map.of();
        String name = toStr(safeBody.get("productName"));
        if (name == null) {
            return new ServiceResponse(400, "Product Name is required.");
        }

        int safeActor = (actor != null && actor > 0) ? actor : 1;
        int qty = Math.max(1, (int) Math.round(toDouble(safeBody.get("numberOfProduct"), toDouble(safeBody.get("stockQty"), 1.0))));
        BigDecimal purchaseAmt = bd(toDouble(safeBody.get("purchaseAmount"), 0.0));
        BigDecimal profitPct = bd(toDouble(safeBody.get("profitPercentage"), 0.0));
        BigDecimal mrp = bd(toDouble(safeBody.get("mrp"),
                purchaseAmt.add(purchaseAmt.multiply(profitPct).divide(bd(100.0), 2, RoundingMode.HALF_UP)).doubleValue()));
        BigDecimal discountPct = bd(toDouble(safeBody.get("discountPercentage"), toDouble(safeBody.get("discountPercent"), 0.0)));
        BigDecimal saleAmt = bd(toDouble(safeBody.get("saleAmount"), toDouble(safeBody.get("salePrice"),
                mrp.subtract(mrp.multiply(discountPct).divide(bd(100.0), 2, RoundingMode.HALF_UP)).max(BigDecimal.ZERO).doubleValue())));
        BigDecimal discountBatchPct = bd(toDouble(
                safeBody.get("discountPercentOnBatch"),
                toDouble(safeBody.get("discount_percent_on_batch"), 0.0)
        ));
        BigDecimal batchAmt = (safeBody.get("batchAmount") != null || safeBody.get("batch_amount") != null)
                ? bd(toDouble(safeBody.get("batchAmount"), toDouble(safeBody.get("batch_amount"), 0.0)))
                : mrp.subtract(mrp.multiply(discountBatchPct).divide(bd(100.0), 2, RoundingMode.HALF_UP))
                .max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        Map validationMap = new LinkedHashMap();
        validationMap.put("purchaseAmount", purchaseAmt);
        validationMap.put("profitPercentage", profitPct);
        validationMap.put("mrp", mrp);
        validationMap.put("discountPercentage", discountPct);
        validationMap.put("saleAmount", saleAmt);
        validationMap.put("discountPercentOnBatch", discountBatchPct);
        validationMap.put("batchAmount", batchAmt);

        List validationErrors = Qrcode.validatePriceAndDiscount(validationMap);
        if (!validationErrors.isEmpty()) {
            return new ServiceResponse(400, Qrcode.buildValidationErrorBody(validationErrors));
        }

        String categoryName = toStr(safeBody.get("categoryName"));
        String categoryCode = toStr(safeBody.get("categoryCode"));
        String brandName = toStr(safeBody.get("brandName"));
        String brandCode = toStr(safeBody.get("brandCode"));
        String supplierName = toStr(safeBody.get("supplierName"));
        String invoiceNo = toStr(safeBody.get("invoiceNo"));
        Date purchaseDate = parseDate(safeBody.get("purchaseDateTime"));
        Date mfgDate = parseDate(safeBody.get("manufacturingDateTime"));
        Date expDate = parseDate(safeBody.get("expiryDateTime"));
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());

        Long supplierId = findSupplierId(supplierName);
        long categoryId = resolveCategoryId(categoryName, categoryCode, safeActor);
        long brandId = resolveBrandId(brandName, brandCode, safeActor);

        List existingMaster = jdbcTemplate.queryForList(
                "SELECT product_id FROM product_master WHERE product_name = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1",
                name
        );
        if (existingMaster.isEmpty()) {
            jdbcTemplate.update(
                    "INSERT INTO product_master (product_name, is_active, is_deleted, created_by, created_at) VALUES (?, 1, 0, ?, ?)",
                    name, safeActor, now
            );
        } else {
            jdbcTemplate.update(
                    "UPDATE product_master SET is_active = 1, updated_by = ?, updated_at = ? WHERE product_name = ? AND COALESCE(is_deleted, 0) = 0",
                    safeActor, now, name
            );
        }

        Long productIdObj = jdbcTemplate.queryForObject(
                "SELECT product_id FROM product_master WHERE product_name = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1",
                Long.class, name
        );
        long productId = productIdObj != null ? productIdObj : 1L;
        BigDecimal qtyDec = BigDecimal.valueOf(qty).setScale(3, RoundingMode.HALF_UP);

        String batchId = generateUniqueBatchId(productId);
        jdbcTemplate.update("""
                INSERT INTO product_batch (batch_id, product_id, supplier_id, supplier_name, purchase_date, manufacturing_date, expiry_date,
                                           purchase_price, mrp, selling_price, quantity_received, quantity_available, quantity_damaged,
                                           invoice_no, batch_status, is_active, is_deleted, created_by, created_at, updated_by, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0.000, ?, 'ACTIVE', 1, 0, ?, ?, NULL, NULL)
                """,
                batchId, productId, supplierId, supplierName, purchaseDate, mfgDate, expDate,
                purchaseAmt, mrp, saleAmt, qtyDec, qtyDec, invoiceNo, safeActor, now
        );

        List created = new ArrayList();
        for (int i = 1; i <= qty; i++) {
            String initialQr = generateUniqueQrCode(i);
            QrInsertResult inserted;
            try {
                inserted = insertProductWithRetry(
                        productId, batchId, safeActor, now, name, initialQr, i,
                        mrp, saleAmt, discountPct, qty, profitPct, purchaseAmt,
                        discountBatchPct, batchAmt, categoryId, brandId
                );
            } catch (Exception ex) {
                return new ServiceResponse(500, Map.of(
                        "error", "QR generation/insert failed",
                        "message", ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName()
                ));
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

    private QrInsertResult insertProductWithRetry(
            long productId, String batchId, int safeActor, Timestamp now, String name,
            String candidateQr, int itemIndex, BigDecimal mrp, BigDecimal saleAmt,
            BigDecimal discountPct, int qty, BigDecimal profitPct, BigDecimal purchaseAmt,
            BigDecimal discountBatchPct, BigDecimal batchAmt, long categoryId, long brandId
    ) throws Exception {
        String qr = candidateQr;
        for (int attempt = 1; attempt <= MAX_QR_RETRIES; attempt++) {
            byte[] qrBytes = QrCodeGenerator.generateProductQrPng(
                    qr, name, batchId, mrp.stripTrailingZeros().toPlainString(),
                    saleAmt.stripTrailingZeros().toPlainString(), 300
            );
            try {
                jdbcTemplate.update("""
                        INSERT INTO product (product_id, batch_id, created_by, created_at,
                                             is_active, is_deleted, product_name, qr_code, qr_image,
                                             discount_percent, mrp, nop, profit_percent, purchase_amount, sale_amount,
                                             discount_percent_on_batch, batch_amount, category_id, brand_id)
                        VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        productId, batchId, safeActor, now, name,
                        qr, qrBytes,
                        discountPct, mrp, qty, profitPct, purchaseAmt, saleAmt,
                        discountBatchPct, batchAmt, categoryId, brandId
                );
                return new QrInsertResult(qr, qrBytes);
            } catch (DataIntegrityViolationException ex) {
                if (!isDuplicateQrError(ex) || attempt == MAX_QR_RETRIES) {
                    throw ex;
                }
                printLog("Duplicate QR collision on attempt " + attempt + " for qr=" + qr + ", regenerating...");
                qr = generateUniqueQrCode(itemIndex);
            }
        }
        throw new IllegalStateException("Failed to insert unique QR after " + MAX_QR_RETRIES + " attempts");
    }

    private record QrInsertResult(String qrCode, byte[] qrBytes) {
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public ServiceResponse scanByQr(String qrCode) {
        String code = qrCode != null ? qrCode.trim() : "";
        if (code.isEmpty()) return new ServiceResponse(400, "QR Code required");

        List rows = new ArrayList();
        jdbcTemplate.query("""
                SELECT p.product_id, p.qr_code, p.product_name, p.mrp, p.sale_amount,
                       b.batch_id, b.purchase_price, COALESCE(b.quantity_available, 0) AS available_qty
                FROM product p
                LEFT JOIN product_batch b ON b.batch_id = p.batch_id
                WHERE TRIM(p.qr_code) = ? AND COALESCE(p.is_deleted, 0) <> 1
                ORDER BY b.created_at DESC LIMIT 1
                """, rs -> {
            Map m = new LinkedHashMap();
            m.put("productId", rs.getLong("product_id"));
            m.put("qrCode", rs.getString("qr_code"));
            m.put("productName", rs.getString("product_name"));
            m.put("mrp", rs.getBigDecimal("mrp"));
            m.put("salePrice", rs.getBigDecimal("sale_amount"));
            m.put("batchId", rs.getString("batch_id"));
            m.put("purchasePrice", rs.getBigDecimal("purchase_price"));
            m.put("availableQty", rs.getBigDecimal("available_qty"));
            rows.add(m);
        }, code);

        if (rows.isEmpty()) {
            return new ServiceResponse(404, "QR Code not found: " + code);
        }
        return new ServiceResponse(200, rows.get(0));
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @Transactional
    public ServiceResponse createSale(Map body, Integer actor) {
        Object rawItems = body != null ? body.get("items") : null;
        if (!(rawItems instanceof List itemList) || itemList.isEmpty()) {
            return new ServiceResponse(400, "Scan at least one product before billing.");
        }

        int actorId = actor != null ? actor : 1;
        jdbcTemplate.update(
                "INSERT IGNORE INTO bill_counter (id, last_bill_number, created_by) VALUES (1, 0, ?)",
                actorId
        );
        jdbcTemplate.update("UPDATE bill_counter SET last_bill_number = last_bill_number + 1 WHERE id = 1");
        Long billNumObj = jdbcTemplate.queryForObject("SELECT last_bill_number FROM bill_counter WHERE id = 1", Long.class);
        long billNumber = billNumObj != null ? billNumObj : 1L;

        BigDecimal totalAmount = BigDecimal.ZERO;
        BigDecimal totalSaved = BigDecimal.ZERO;
        int totalQty = 0;
        List processedItems = new ArrayList();

        for (Object obj : itemList) {
            if (!(obj instanceof Map item)) continue;

            String qr = toStr(item.get("qrCode"));
            if (qr != null) {
                qr = qr.trim();
                if (qr.isEmpty()) qr = null;
            }

            long pid = (long) Math.max(1, Math.round(toDouble(item.get("productId"), 0)));
            int qty = Math.max(1, (int) Math.round(toDouble(item.get("quantity"), 1)));
            String pName = null;
            String batchId = toStr(item.get("batchId"));
            if (batchId != null && batchId.isBlank()) batchId = null;

            BigDecimal defaultMrp = BigDecimal.ZERO;
            BigDecimal defaultSale = BigDecimal.ZERO;

            if (qr != null) {
                List pRows = jdbcTemplate.queryForList(
                        "SELECT product_id, product_name, batch_id, mrp, sale_amount FROM product WHERE TRIM(qr_code) = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1",
                        qr
                );
                if (!pRows.isEmpty()) {
                    Map pr = (Map) pRows.get(0);
                    pid = ((Number) pr.get("product_id")).longValue();
                    pName = String.valueOf(pr.get("product_name"));
                    if (batchId == null && pr.get("batch_id") != null) {
                        batchId = String.valueOf(pr.get("batch_id")).trim();
                    }
                    defaultMrp = bd(toDouble(pr.get("mrp"), 0.0));
                    defaultSale = bd(toDouble(pr.get("sale_amount"), 0.0));
                }
            }

            List mRows = jdbcTemplate.queryForList(
                    "SELECT product_name FROM product_master WHERE product_id = ? AND COALESCE(is_deleted, 0) = 0",
                    pid
            );
            if (mRows.isEmpty()) {
                return new ServiceResponse(400, "Product not found in product_master: " + pid);
            }
            if (pName == null) pName = String.valueOf(((Map) mRows.get(0)).get("product_name"));

            BigDecimal mrp = bd(toDouble(item.get("mrp"), defaultMrp.doubleValue()));
            BigDecimal salePrice = bd(toDouble(item.get("salePrice"), defaultSale.doubleValue()));
            BigDecimal purchPrice = BigDecimal.ZERO;

            List bRows = jdbcTemplate.queryForList(
                    "SELECT batch_id, purchase_price, quantity_available FROM product_batch WHERE product_id = ? AND quantity_available > 0 AND COALESCE(is_deleted, 0) = 0 ORDER BY created_at ASC LIMIT 1",
                    pid
            );
            if (!bRows.isEmpty()) {
                Map br = (Map) bRows.get(0);
                String bid = String.valueOf(br.get("batch_id")).trim();
                batchId = bid;
                purchPrice = bd(toDouble(br.get("purchase_price"), 0.0));
                double avail = toDouble(br.get("quantity_available"), 0.0);
                double nextAvail = Math.max(0.0, avail - qty);
                String nextStatus = nextAvail <= 0 ? "EMPTY" : "ACTIVE";
                jdbcTemplate.update(
                        "UPDATE product_batch SET quantity_available = ?, batch_status = ?, updated_at = NOW() WHERE batch_id = ?",
                        nextAvail, nextStatus, bid
                );
            }

            if (qr != null) {
                jdbcTemplate.update("UPDATE scaned_qrcod SET status = 1 WHERE TRIM(q_rcode) = ? AND status = 0", qr);
            }

            BigDecimal lineTotal = salePrice.multiply(bd(qty)).setScale(2, RoundingMode.HALF_UP);
            BigDecimal savedLine = mrp.subtract(salePrice).max(BigDecimal.ZERO).multiply(bd(qty)).setScale(2, RoundingMode.HALF_UP);
            BigDecimal profitLoss = salePrice.subtract(purchPrice).multiply(bd(qty)).setScale(2, RoundingMode.HALF_UP);
            totalAmount = totalAmount.add(lineTotal);
            totalSaved = totalSaved.add(savedLine);
            totalQty += qty;

            Map lineMap = new LinkedHashMap();
            lineMap.put("productId", pid);
            lineMap.put("productName", pName);
            lineMap.put("batchId", batchId);
            lineMap.put("qrCode", qr);
            lineMap.put("mrp", mrp);
            lineMap.put("salePrice", salePrice);
            lineMap.put("purchasePrice", purchPrice);
            lineMap.put("quantity", qty);
            lineMap.put("lineTotal", lineTotal);
            lineMap.put("savedAmount", savedLine);
            lineMap.put("profitLoss", profitLoss);
            processedItems.add(lineMap);
        }

        totalAmount = totalAmount.setScale(2, RoundingMode.HALF_UP);
        totalSaved = totalSaved.setScale(2, RoundingMode.HALF_UP);
        Timestamp billTs = Timestamp.valueOf(LocalDateTime.now());

        jdbcTemplate.update(
                "INSERT INTO sale (bill_number, bill_date, total_amount, created_by) VALUES (?, ?, ?, ?)",
                billNumber, billTs, totalAmount, actorId
        );

        for (Object itemObj : processedItems) {
            if (!(itemObj instanceof Map pi)) continue;
            jdbcTemplate.update("""
                INSERT INTO sale_details (bill_number, product_id, product_name, mrp, sale_price,
                purchase_price, quantity, line_total, profit_loss, created_by, batch_id, qr_code)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                    billNumber,
                    pi.get("productId"),
                    pi.get("productName"),
                    pi.get("mrp"),
                    pi.get("salePrice"),
                    pi.get("purchasePrice"),
                    pi.get("quantity"),
                    pi.get("lineTotal"),
                    pi.get("profitLoss"),
                    actorId,
                    pi.get("batchId"),
                    pi.get("qrCode")
            );
        }

        Map resp = new LinkedHashMap();
        resp.put("billNumber", billNumber);
        resp.put("billDate", billTs.toLocalDateTime().toString());
        resp.put("cashier", actorId);
        resp.put("totalAmount", totalAmount);
        resp.put("totalSaved", totalSaved);
        resp.put("totalQty", totalQty);
        resp.put("itemCount", processedItems.size());
        resp.put("items", processedItems);
        return new ServiceResponse(200, resp);
    }


    @SuppressWarnings({"rawtypes", "unchecked"})
    public List getSaleDetails() {
        List rows = new ArrayList();
        jdbcTemplate.query("""
                SELECT sd.id, sd.bill_number, s.bill_date, sd.product_id, sd.product_name,
                       sd.mrp, sd.sale_price, sd.quantity, sd.line_total, s.total_amount
                FROM sale_details sd
                JOIN sale s ON s.bill_number = sd.bill_number
                ORDER BY sd.id DESC
                """, rs -> {
            Map m = new LinkedHashMap();
            m.put("id", rs.getLong("id"));
            m.put("billNumber", rs.getLong("bill_number"));
            m.put("billDate", rs.getTimestamp("bill_date"));
            m.put("productId", rs.getLong("product_id"));
            m.put("productName", rs.getString("product_name"));
            m.put("mrp", rs.getBigDecimal("mrp"));
            m.put("salePrice", rs.getBigDecimal("sale_price"));
            m.put("quantity", rs.getInt("quantity"));
            m.put("lineTotal", rs.getBigDecimal("line_total"));
            m.put("billTotal", rs.getBigDecimal("total_amount"));
            rows.add(m);
        });
        return rows;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public List getProfitLoss() {
        List rows = new ArrayList();
        jdbcTemplate.query("""
                SELECT sd.bill_number, s.bill_date, sd.product_id, sd.product_name, sd.quantity,
                       sd.purchase_price, sd.sale_price, sd.line_total,
                       (sd.purchase_price * sd.quantity) AS total_cost, sd.profit_loss
                FROM sale_details sd
                JOIN sale s ON s.bill_number = sd.bill_number
                ORDER BY sd.id DESC
                """, rs -> {
            Map m = new LinkedHashMap();
            m.put("billNumber", rs.getLong("bill_number"));
            m.put("billDate", rs.getTimestamp("bill_date"));
            m.put("productId", rs.getLong("product_id"));
            m.put("productName", rs.getString("product_name"));
            m.put("quantity", rs.getInt("quantity"));
            m.put("purchasePrice", rs.getBigDecimal("purchase_price"));
            m.put("salePrice", rs.getBigDecimal("sale_price"));
            m.put("saleTotal", rs.getBigDecimal("line_total"));
            m.put("costTotal", rs.getBigDecimal("total_cost"));
            m.put("profitLoss", rs.getBigDecimal("profit_loss"));
            rows.add(m);
        });
        return rows;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public List getStockSummary() {
        List rows = new ArrayList();
        jdbcTemplate.query("""
                SELECT pm.product_id, pm.product_name,
                       COALESCE(MAX(p.mrp), 0) AS mrp,
                       COALESCE(MAX(p.sale_amount), 0) AS sale_price,
                       COALESCE(SUM(b.quantity_received), 0) AS received_qty,
                       COALESCE(SUM(b.quantity_available), 0) AS available_qty,
                       COALESCE(SUM(b.quantity_damaged), 0) AS damaged_qty,
                       COALESCE(SUM(b.quantity_available * b.purchase_price), 0) AS stock_value
                FROM product_master pm
                LEFT JOIN product p ON p.product_id = pm.product_id AND COALESCE(p.is_deleted, 0) = 0
                LEFT JOIN product_batch b ON b.product_id = pm.product_id AND COALESCE(b.is_deleted, 0) = 0
                WHERE COALESCE(pm.is_deleted, 0) = 0
                GROUP BY pm.product_id, pm.product_name
                ORDER BY pm.product_id DESC
                """, rs -> {
            Map m = new LinkedHashMap();
            m.put("productId", rs.getLong("product_id"));
            m.put("productName", rs.getString("product_name"));
            m.put("mrp", rs.getBigDecimal("mrp"));
            m.put("salePrice", rs.getBigDecimal("sale_price"));
            m.put("quantityReceived", rs.getBigDecimal("received_qty"));
            m.put("quantityAvailable", rs.getBigDecimal("available_qty"));
            m.put("quantityDamaged", rs.getBigDecimal("damaged_qty"));
            m.put("stockValue", rs.getBigDecimal("stock_value"));
            rows.add(m);
        });
        return rows;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @Transactional
    public ServiceResponse pushScannedToWeb(Map body, long userId, Object sessionUserTypeObj) {

        if (sessionUserTypeObj == null) {
            return new ServiceResponse(401, Map.of("error", "Authentication required"));
        }
        long sessionUserType = Long.parseLong(sessionUserTypeObj.toString().trim());
        if (sessionUserType != 2L) {
            Map<String, Object> resp = new LinkedHashMap<>();
            resp.put("userType", sessionUserType);
            resp.put("userId", userId);
            resp.put("message", "Only M-POS users allowed");
            return new ServiceResponse(403, resp);
        }

        Map safeBody = body != null ? body : Map.of();
        String qrCode = toStr(safeBody.get("qrCode"));
        if (qrCode == null) qrCode = toStr(safeBody.get("productId"));
        if (qrCode == null) qrCode = toStr(safeBody.get("q_rcode"));
        if (qrCode == null) {
            return new ServiceResponse(400, Map.of("message", "qrCode is required"));
        }

        List existingRows = jdbcTemplate.queryForList(
                "SELECT id FROM scaned_qrcod WHERE TRIM(q_rcode) = ? AND created_by = ? LIMIT 1",
                qrCode, userId
        );
        if (!existingRows.isEmpty()) {
            Map dupResp = new LinkedHashMap();
            dupResp.put("alreadyAdded", true);
            dupResp.put("qrCode", qrCode);
            dupResp.put("userid", userId);
            dupResp.put("message", "already added");
            return new ServiceResponse(409, dupResp);
        }

        long nowMillis = System.currentTimeMillis();
        jdbcTemplate.update(
                "INSERT INTO scaned_qrcod (q_rcode, date_time, status, created_by) VALUES (?, ?, 0, ?)",
                qrCode, nowMillis, userId
        );

        Map prodDetails = lookupProductForQr(qrCode, safeBody);
        Map payload = new LinkedHashMap();
        payload.put("qrCode", qrCode);
        payload.put("productId", prodDetails.get("productId"));
        payload.put("productName", prodDetails.get("productName"));
        payload.put("mrp", prodDetails.get("mrp"));
        payload.put("salePrice", prodDetails.get("salePrice"));
        payload.put("quantity", 1);
        payload.put("status", 0);
        payload.put("userid", userId);
        payload.put("scannedAt", nowMillis);
        payload.put("alreadyAdded", false);
        payload.put("message", "QR added to scaned_qrcod");
        latestScannedWebItem = payload;
        return new ServiceResponse(200, payload);
    }

    @SuppressWarnings("rawtypes")
    public ServiceResponse getLatestScannedForWeb(long userId) {
        if (latestScannedWebItem == null) {
            List pending = fetchPendingScannedQrcodes(userId, 0);
            if (pending.isEmpty()) {
                return new ServiceResponse(204, null);
            }
            return new ServiceResponse(200, pending.get(pending.size() - 1));
        }
        return new ServiceResponse(200, latestScannedWebItem);
    }

    @SuppressWarnings("rawtypes")
    public List getPendingScanned(Long userid, Integer status, long fallbackUserId) {
        long targetUserId = userid != null ? userid : fallbackUserId;
        return fetchPendingScannedQrcodes(targetUserId, status);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private List fetchPendingScannedQrcodes(Long userid, Integer status) {
        printLog("fetchPendingScannedQrcodes for userId: " + userid);
        List result = new ArrayList();
        jdbcTemplate.query("""
                SELECT s.id, TRIM(s.q_rcode) AS qr_code, s.date_time, s.status, s.created_by,
                       p.product_id, p.product_name, p.mrp, p.sale_amount
                FROM scaned_qrcod s
                LEFT JOIN product p ON TRIM(p.qr_code) = TRIM(s.q_rcode)
                AND COALESCE(p.is_deleted, 0) <> 1
                WHERE s.created_by = ? AND s.status = ?
                ORDER BY s.id ASC
                """, rs -> {
            String code = rs.getString("qr_code");
            if (code == null || code.trim().isEmpty()) return;
            code = code.trim();
            Map item = new LinkedHashMap();
            item.put("scanId", rs.getLong("id"));
            item.put("qrCode", code);
            item.put("dateTime", rs.getLong("date_time"));
            item.put("status", rs.getInt("status"));
            item.put("userid", rs.getLong("created_by"));
            item.put("productId", rs.getLong("product_id"));
            item.put("productName", rs.getString("product_name"));
            item.put("mrp", rs.getBigDecimal("mrp"));
            item.put("salePrice", rs.getBigDecimal("sale_amount"));
            item.put("quantity", 1);
            result.add(item);
        }, userid, status != null ? status : 0);
        return result;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private Map lookupProductForQr(String qrCode, Map body) {
        Map out = new LinkedHashMap();
        out.put("productId", body != null && body.get("productId") != null ? body.get("productId") : qrCode);
        out.put("productName", body != null && toStr(body.get("productName")) != null ? toStr(body.get("productName")) : ("QR-" + qrCode));
        out.put("mrp", body != null && body.get("mrp") != null ? body.get("mrp") : BigDecimal.ZERO);
        out.put("salePrice", body != null && body.get("salePrice") != null ? body.get("salePrice") : BigDecimal.ZERO);

        jdbcTemplate.query("""
                SELECT product_id, product_name, mrp, sale_amount
                FROM product
                WHERE TRIM(qr_code) = ? AND COALESCE(is_deleted, 0) <> 1
                LIMIT 1
                """, rs -> {
            out.put("productId", rs.getLong("product_id"));
            if (rs.getString("product_name") != null) out.put("productName", rs.getString("product_name"));
            if (rs.getBigDecimal("mrp") != null) out.put("mrp", rs.getBigDecimal("mrp"));
            if (rs.getBigDecimal("sale_amount") != null) out.put("salePrice", rs.getBigDecimal("sale_amount"));
        }, qrCode);
        return out;
    }

    private long resolveCategoryId(String categoryName, String categoryCode, int actorId) {
        String name = (categoryName == null || categoryName.isBlank()) ? "General" : categoryName.trim();
        List rows = jdbcTemplate.queryForList(
                "SELECT category_id FROM categories WHERE LOWER(category_name) = LOWER(?) AND COALESCE(is_deleted, 0) = 0 LIMIT 1",
                name
        );
        if (!rows.isEmpty()) {
            return ((Number) ((Map) rows.get(0)).get("category_id")).longValue();
        }
        String code = (categoryCode == null || categoryCode.isBlank()) ? "CAT-GEN" : categoryCode.trim();
        jdbcTemplate.update(
                "INSERT INTO categories (category_code, category_name, is_active, is_deleted, created_by, created_at) VALUES (?, ?, 1, 0, ?, NOW())",
                code, name, actorId
        );
        Long id = jdbcTemplate.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
        return id != null ? id : 1L;
    }

    private long resolveBrandId(String brandName, String brandCode, int actorId) {
        String name = (brandName == null || brandName.isBlank()) ? "Generic" : brandName.trim();
        List rows = jdbcTemplate.queryForList(
                "SELECT brand_id FROM brand WHERE LOWER(brand_name) = LOWER(?) AND COALESCE(is_deleted, 0) = 0 LIMIT 1",
                name
        );
        if (!rows.isEmpty()) {
            return ((Number) ((Map) rows.get(0)).get("brand_id")).longValue();
        }
        String code = (brandCode == null || brandCode.isBlank()) ? "BRD-GEN" : brandCode.trim();
        jdbcTemplate.update(
                "INSERT INTO brand (brand_code, brand_name, is_active, is_deleted, created_by, created_at) VALUES (?, ?, 1, 0, ?, NOW())",
                code, name, actorId
        );
        Long id = jdbcTemplate.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
        return id != null ? id : 1L;
    }

    private Long findSupplierId(String supplierName) {
        if (supplierName == null || supplierName.isBlank()) return null;
        try {
            List rows = jdbcTemplate.queryForList(
                    "SELECT supplier_id FROM supplier WHERE LOWER(supplier_name) = LOWER(?) AND COALESCE(is_deleted, 0) = 0 LIMIT 1",
                    supplierName.trim()
            );
            if (!rows.isEmpty()) {
                return ((Number) ((Map) rows.get(0)).get("supplier_id")).longValue();
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private Date parseDate(Object val) {
        if (val == null) return null;
        String s = val.toString().trim();
        if (s.isEmpty()) return null;
        try {
            if (s.length() >= 10) {
                return Date.valueOf(LocalDate.parse(s.substring(0, 10)));
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private BigDecimal bd(double d) {
        return BigDecimal.valueOf(d).setScale(2, RoundingMode.HALF_UP);
    }

    private double toDouble(Object v, double def) {
        if (v == null) return def;
        try {
            String s = v.toString().trim();
            return s.isEmpty() ? def : Double.parseDouble(s);
        } catch (Exception e) {
            return def;
        }
    }

    private String toStr(Object v) {
        if (v == null) return null;
        String s = v.toString().trim();
        return s.isEmpty() ? null : s;
    }

    private String escapeJson(String value) {
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    public record GeneratedQrcode(byte[] image, String qrCodeId, String generatedAt) {
    }

    @SuppressWarnings("rawtypes")
    public List getProductsByBatchId(String batchId) {
        if (batchId == null || batchId.isBlank()) {
            return Collections.emptyList();
        }
        return Qrcode.findProductsByBatchIdSql(jdbcTemplate, batchId);
    }
}