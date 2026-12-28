package com.coe.service;

import com.coe.entity.biling;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.interceptor.TransactionAspectSupport;

import javax.imageio.ImageIO;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.List;

import static com.coe.util.Common.printLog;

@Service
public class bilingService {

    private final JdbcTemplate jdbcTemplate;
    private volatile Map latestScannedWebItem = null;

    public bilingService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @SuppressWarnings("rawtypes")
    public ServiceResponse scanByQr(String qrCode) {
        try {
            String code = toStr(qrCode);
            if (code == null) {
                return alertResponse(400, "Alert: QR Code is required.", null);
            }
            if (code.length() > 255) {
                return alertResponse(400, "Alert: QR Code exceeds maximum length of 255.", code);
            }
            Map row = biling.scanByQrSql(jdbcTemplate, code);
            if (row == null) {
                return alertResponse(404, "Alert: QR Code not found: " + code, code);
            }
            return new ServiceResponse(200, row);
        } catch (DataAccessException ex) {
            return alertFailure(500, "Alert: Database error while scanning QR code.", qrCode, ex);
        } catch (Exception ex) {
            return alertFailure(500, "Alert: Unexpected error while scanning QR code.", qrCode, ex);
        }
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @Transactional
    public ServiceResponse createSale(Map body, Integer actor) {
        try {
            if (body == null || body.isEmpty()) {
                return alertResponse(400, "Alert: Request body is required.", null);
            }
            Object rawItems = body.get("items");
            if (!(rawItems instanceof List itemList) || itemList.isEmpty()) {
                return alertResponse(400, "Alert: Scan at least one product before billing.", null);
            }
            if (actor == null || actor <= 0) {
                return alertResponse(400, "Alert: Valid cashier/actor is required.", null);
            }

            Integer actorExists = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM user_name WHERE userid = ? AND COALESCE(is_deleted, 0) = 0 AND COALESCE(is_active, 1) = 1",
                    Integer.class,
                    actor
            );
            if (actorExists == null || actorExists == 0) {
                return alertResponse(400, "Alert: Cashier user account does not exist or is inactive: " + actor, null);
            }

            int actorId = actor;
            BigDecimal totalAmount = BigDecimal.ZERO;
            BigDecimal totalSaved = BigDecimal.ZERO;
            int totalQty = 0;
            List processedItems = new ArrayList();
            Map<String, Integer> requestedQtyByBatch = new LinkedHashMap<>();
            Set<String> seenBatchQrInBill = new HashSet<>();
            Set<String> seenQrInBill = new HashSet<>();

            for (Object obj : itemList) {
                if (!(obj instanceof Map item)) {
                    return rollbackAlert(400, "Alert: Invalid sale item format.", null, null);
                }

                Object rawQr = item.get("qrCode");
                if (rawQr == null || !(rawQr instanceof String || rawQr instanceof Number)) {
                    return rollbackAlert(400, "Alert: qrCode is required and must be a valid value.", null, null);
                }
                String qr = toStr(rawQr);
                if (qr == null) {
                    return rollbackAlert(400, "Alert: qrCode cannot be blank.", null, null);
                }
                if (qr.length() > 255) {
                    return rollbackAlert(400, "Alert: qrCode exceeds maximum length of 255.", qr, null);
                }

                Object rawQty = item.get("quantity");
                if (rawQty == null || rawQty instanceof Boolean) {
                    return rollbackAlert(400, "Alert: quantity is required for qrCode=" + qr, qr, null);
                }
                Double qtyNum = toStrictPositiveIntLikeDouble(rawQty);
                if (qtyNum == null || qtyNum <= 0 || qtyNum % 1.0 != 0.0) {
                    return rollbackAlert(400, "Alert: quantity must be a positive integer for qrCode=" + qr, qr, null);
                }
                int qty = qtyNum.intValue();

                List pRows = biling.findProductByQr(jdbcTemplate, qr);
                if (pRows == null || pRows.isEmpty() || !(pRows.get(0) instanceof Map pr)) {
                    return rollbackAlert(404, "Alert: Product not found in product table for qrCode=" + qr, qr, null);
                }

                int prodDeleted = toInt(pr.get("is_deleted"), 0);
                int prodActive = toInt(pr.get("is_active"), 1);
                if (prodDeleted != 0 || prodActive != 1) {
                    return rollbackAlert(400, "Alert: Product is inactive or deleted for qrCode=" + qr, qr, null);
                }

                Object dbPidObj = pr.get("product_id");
                Object dbBatchObj = pr.get("batch_id");
                if (!(dbPidObj instanceof Number) || dbBatchObj == null) {
                    return rollbackAlert(400, "Alert: Product missing product_id or batch_id for qrCode=" + qr, qr, null);
                }
                long pid = ((Number) dbPidObj).longValue();
                if (pid <= 0L) {
                    return rollbackAlert(400, "Alert: Invalid product_id for qrCode=" + qr, qr, null);
                }
                String batchId = toStr(dbBatchObj);
                if (batchId == null || batchId.length() > 50) {
                    return rollbackAlert(400, "Alert: Invalid batch_id in product table for qrCode=" + qr, qr, null);
                }

                if (item.containsKey("batchId") && item.get("batchId") != null) {
                    String reqBatchId = toStr(item.get("batchId"));
                    if (reqBatchId == null || !reqBatchId.equals(batchId)) {
                        return rollbackAlert(400, "Alert: batchId mismatch for qrCode=" + qr, qr, batchId);
                    }
                }

                if (!seenQrInBill.add(qr)) {
                    return rollbackAlert(409, "Alert: Duplicate qrCode in bill: " + qr, qr, batchId);
                }
                String compositeKey = batchId + "::" + qr;
                if (!seenBatchQrInBill.add(compositeKey)) {
                    return rollbackAlert(409, "Alert: Duplicate (batch_id, qr_code) in bill: " + compositeKey, qr, batchId);
                }

                Integer alreadySoldByPair = jdbcTemplate.queryForObject(
                        "SELECT COUNT(*) FROM sale_details WHERE batch_id = ? AND qr_code = ?",
                        Integer.class,
                        batchId,
                        qr
                );
                if (alreadySoldByPair != null && alreadySoldByPair > 0) {
                    return rollbackAlert(409, "Alert: QR code already billed: " + compositeKey, qr, batchId);
                }

                Integer alreadySoldByQr = jdbcTemplate.queryForObject(
                        "SELECT COUNT(*) FROM sale_details WHERE qr_code = ?",
                        Integer.class,
                        qr
                );
                if (alreadySoldByQr != null && alreadySoldByQr > 0) {
                    return rollbackAlert(409, "Alert: QR code already exists in sale_details: " + qr, qr, batchId);
                }

                List mRows = biling.findProductMasterById(jdbcTemplate, pid);
                if (mRows == null || mRows.isEmpty() || !(mRows.get(0) instanceof Map mr)) {
                    return rollbackAlert(400, "Alert: Product not found in product_master: " + pid, qr, batchId);
                }
                if (toInt(mr.get("is_deleted"), 0) != 0) {
                    return rollbackAlert(400, "Alert: Product master record is deleted: " + pid, qr, batchId);
                }

                String pName = toStr(pr.get("product_name"));
                if (pName == null) {
                    pName = toStr(mr.get("product_name"));
                }
                if (pName == null) {
                    return rollbackAlert(400, "Alert: product_name is missing for qrCode=" + qr, qr, batchId);
                }

                List bRows = biling.findBatchById(jdbcTemplate, batchId);
                if (bRows == null || bRows.isEmpty() || !(bRows.get(0) instanceof Map br)) {
                    return rollbackAlert(400, "Alert: Batch not found in product_batch: " + batchId, qr, batchId);
                }

                String batchStatus = br.get("batch_status") != null ? String.valueOf(br.get("batch_status")).trim() : "";
                int batchActive = toInt(br.get("is_active"), 0);
                int batchDeleted = toInt(br.get("is_deleted"), 0);
                double avail = toDouble(br.get("quantity_available"), 0.0);

                if (batchDeleted != 0 || batchActive != 1 || "EMPTY".equalsIgnoreCase(batchStatus) || avail <= 0.0) {
                    return rollbackAlert(400, "Alert: Batch " + batchId + " has zero or unavailable stock.", qr, batchId);
                }

                int cumulativeBatchQty = requestedQtyByBatch.getOrDefault(batchId, 0) + qty;
                if (cumulativeBatchQty > avail) {
                    return rollbackAlert(400, "Alert: Insufficient quantity_available in batch " + batchId, qr, batchId);
                }

                BigDecimal mrp = toStrictBigDecimal(pr.get("mrp"));
                BigDecimal salePrice = toStrictBigDecimal(pr.get("sale_amount"));
                BigDecimal purchPrice = toStrictBigDecimal(br.get("purchase_price"));
                if (mrp == null || salePrice == null || purchPrice == null
                        || mrp.compareTo(BigDecimal.ZERO) <= 0
                        || salePrice.compareTo(BigDecimal.ZERO) < 0
                        || purchPrice.compareTo(BigDecimal.ZERO) < 0) {
                    return rollbackAlert(400, "Alert: Invalid pricing on product/batch for qrCode=" + qr, qr, batchId);
                }

                int updated = jdbcTemplate.update(
                        "UPDATE product_batch " +
                                "SET quantity_available = quantity_available - ?, " +
                                "    batch_status = CASE WHEN (quantity_available - ?) <= 0 THEN 'EMPTY' ELSE 'ACTIVE' END, " +
                                "    updated_by = ?, updated_at = NOW() " +
                                "WHERE batch_id = ? AND quantity_available >= ? AND COALESCE(is_deleted, 0) = 0 AND COALESCE(is_active, 0) = 1",
                        qty, qty, actorId, batchId, qty
                );
                if (updated == 0) {
                    return rollbackAlert(409, "Alert: Stock depleted concurrently for batch " + batchId, qr, batchId);
                }
                requestedQtyByBatch.put(batchId, cumulativeBatchQty);

                try {
                    biling.markScannedQrConsumed(jdbcTemplate, qr, actorId);
                } catch (DataAccessException ex) {
                    return rollbackFailure(500, "Alert: Failed to mark scanned QR as consumed.", qr, batchId, ex);
                }

                BigDecimal lineTotal = salePrice.multiply(BigDecimal.valueOf(qty)).setScale(2, RoundingMode.HALF_UP);
                BigDecimal savedLine = mrp.subtract(salePrice).max(BigDecimal.ZERO)
                        .multiply(BigDecimal.valueOf(qty)).setScale(2, RoundingMode.HALF_UP);
                BigDecimal profitLoss = salePrice.subtract(purchPrice)
                        .multiply(BigDecimal.valueOf(qty)).setScale(2, RoundingMode.HALF_UP);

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

            if (processedItems.isEmpty()) {
                return rollbackAlert(400, "Alert: No valid items to bill.", null, null);
            }

            long billNumber;
            try {
                billNumber = biling.nextBillNumber(jdbcTemplate, actorId);
                if (billNumber <= 0L) {
                    return rollbackAlert(500, "Alert: Invalid bill number generated.", null, null);
                }
            } catch (DataAccessException ex) {
                return rollbackFailure(500, "Alert: Failed to generate bill number.", null, null, ex);
            }

            totalAmount = totalAmount.setScale(2, RoundingMode.HALF_UP);
            totalSaved = totalSaved.setScale(2, RoundingMode.HALF_UP);
            Timestamp billTs = Timestamp.valueOf(LocalDateTime.now());

            byte[] billImage = renderBillReceiptPng(billNumber, billTs, actorId, totalAmount, totalSaved, totalQty, processedItems);
            if (billImage == null || billImage.length == 0) {
                return rollbackAlert(500, "Alert: Failed to render bill receipt image.", null, null);
            }

            try {
                biling.insertSaleHeader(jdbcTemplate, billNumber, billTs, totalAmount, billImage, actorId);
            } catch (DuplicateKeyException ex) {
                return rollbackFailure(409, "Alert: Duplicate bill_number in sale table.", null, null, ex);
            } catch (DataIntegrityViolationException ex) {
                return rollbackFailure(400, "Alert: Invalid sale header constraint.", null, null, ex);
            } catch (DataAccessException ex) {
                return rollbackFailure(500, "Alert: Database error while saving sale header.", null, null, ex);
            }

            for (Object itemObj : processedItems) {
                if (!(itemObj instanceof Map pi)) continue;
                String piQr = toStr(pi.get("qrCode"));
                String piBatch = toStr(pi.get("batchId"));
                try {
                    biling.insertSaleDetail(jdbcTemplate, billNumber, pi, actorId);
                } catch (DuplicateKeyException ex) {
                    return rollbackFailure(409, "Alert: Duplicate (batch_id, qr_code) in sale_details.", piQr, piBatch, ex);
                } catch (DataIntegrityViolationException ex) {
                    return rollbackFailure(400, "Alert: Foreign key or constraint error in sale_details.", piQr, piBatch, ex);
                } catch (DataAccessException ex) {
                    return rollbackFailure(500, "Alert: Database error while saving sale_details.", piQr, piBatch, ex);
                }
            }

            String billImageBase64 = "data:image/png;base64," + Base64.getEncoder().encodeToString(billImage);
            Map resp = new LinkedHashMap();
            resp.put("billNumber", billNumber);
            resp.put("billDate", billTs.toLocalDateTime().toString());
            resp.put("cashier", actorId);
            resp.put("totalAmount", totalAmount);
            resp.put("totalSaved", totalSaved);
            resp.put("totalQty", totalQty);
            resp.put("itemCount", processedItems.size());
            resp.put("billImageSaved", true);
            resp.put("billImageBase64", billImageBase64);
            resp.put("items", processedItems);
            return new ServiceResponse(200, resp);
        } catch (DataAccessException ex) {
            return rollbackFailure(500, "Alert: Database error during createSale.", null, null, ex);
        } catch (Exception ex) {
            return rollbackFailure(500, "Alert: Unexpected error during createSale.", null, null, ex);
        }
    }

    @SuppressWarnings("rawtypes")
    private byte[] renderBillReceiptPng(long billNumber,
                                        Timestamp billTs,
                                        int actorId,
                                        BigDecimal totalAmount,
                                        BigDecimal totalSaved,
                                        int totalQty,
                                        List items) {
        final double scale = 3.0;
        final int width = 560;
        final int padX = 28;
        final int qtyRight = 328;
        final int mrpRight = 396;
        final int priceRight = 464;
        final int rightEdge = width - padX;

        List<String[]> wrappedRows = new ArrayList<>();
        int linesCount = 0;
        if (items != null) {
            for (Object obj : items) {
                if (!(obj instanceof Map m)) continue;
                String rawName = String.valueOf(m.get("productName"));
                List<String> nameLines = wrapText(rawName, 44);
                wrappedRows.add(nameLines.toArray(new String[0]));
                linesCount += nameLines.size() + 1;
            }
        }

        int height = 340 + linesCount * 22;
        int pxW = (int) Math.round(width * scale);
        int pxH = (int) Math.round(height * scale);

        BufferedImage img = new BufferedImage(pxW, pxH, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        try {
            g.scale(scale, scale);
            g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_FRACTIONALMETRICS, RenderingHints.VALUE_FRACTIONALMETRICS_ON);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);

            g.setColor(Color.WHITE);
            g.fillRect(0, 0, width, height);

            Color ink = new Color(15, 23, 42);
            Color rule = new Color(148, 163, 184);
            Font titleFont = new Font("SansSerif", Font.BOLD, 22);
            Font subFont = new Font("SansSerif", Font.PLAIN, 13);
            Font boldFont = new Font("SansSerif", Font.BOLD, 13);
            Font totalFont = new Font("SansSerif", Font.BOLD, 17);

            int y = 38;
            drawCentered(g, "TAX INVOICE", width, y, boldFont, ink);
            y += 28;
            drawCentered(g, "C-MART RETAIL", width, y, titleFont, ink);
            y += 22;
            drawCentered(g, "Bharatganj Market, Prayagraj", width, y, subFont, ink);

            String dateStr = billTs.toLocalDateTime().format(DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm"));
            y += 34;
            g.setFont(boldFont);
            g.setColor(ink);
            g.drawString("Bill No : " + billNumber, padX, y);
            drawRight(g, "Date : " + dateStr, rightEdge, y, subFont, ink);

            y += 22;
            g.drawString("Cashier : " + actorId, padX, y);

            y += 14;
            g.setColor(rule);
            g.setStroke(new BasicStroke(1.2f));
            g.drawLine(padX, y, rightEdge, y);

            y += 24;
            g.setFont(boldFont);
            g.setColor(ink);
            g.drawString("SN. ITEM", padX, y);
            drawRight(g, "QTY", qtyRight, y, boldFont, ink);
            drawRight(g, "MRP", mrpRight, y, boldFont, ink);
            drawRight(g, "PRICE", priceRight, y, boldFont, ink);
            drawRight(g, "AMOUNT", rightEdge, y, boldFont, ink);

            y += 12;
            g.setColor(rule);
            g.drawLine(padX, y, rightEdge, y);

            int idx = 0;
            if (items != null) {
                for (Object obj : items) {
                    if (!(obj instanceof Map m)) continue;
                    String[] nameParts = wrappedRows.get(idx++);
                    y += 22;
                    g.setFont(boldFont);
                    g.setColor(ink);
                    g.drawString(idx + ". " + nameParts[0], padX, y);
                    for (int n = 1; n < nameParts.length; n++) {
                        y += 18;
                        g.setFont(subFont);
                        g.drawString("   " + nameParts[n], padX, y);
                    }

                    y += 20;
                    int q = toInt(m.get("quantity"), 0);
                    BigDecimal mrp = bd(toDouble(m.get("mrp"), 0.0));
                    BigDecimal sp = bd(toDouble(m.get("salePrice"), 0.0));
                    BigDecimal lt = bd(toDouble(m.get("lineTotal"), 0.0));

                    g.setFont(subFont);
                    drawRight(g, String.valueOf(q), qtyRight, y, subFont, ink);
                    drawRight(g, mrp.toPlainString(), mrpRight, y, subFont, ink);
                    drawRight(g, sp.toPlainString(), priceRight, y, subFont, ink);
                    drawRight(g, lt.toPlainString(), rightEdge, y, boldFont, ink);
                }
            }

            y += 18;
            g.setColor(rule);
            g.drawLine(padX, y, rightEdge, y);

            y += 26;
            g.setColor(ink);
            g.drawString("Total Qty : " + totalQty, padX, y);
            drawRight(g, "Sub Total (Rs.) " + totalAmount.toPlainString(), rightEdge, y, subFont, ink);

            y += 28;
            drawRight(g, "Net Amount (Rs.) " + totalAmount.toPlainString(), rightEdge, y, totalFont, ink);

            if (totalSaved.compareTo(BigDecimal.ZERO) > 0) {
                y += 24;
                drawRight(g, "You Saved (Rs.) " + totalSaved.toPlainString(), rightEdge, y, boldFont, ink);
            }

            y += 38;
            drawCentered(g, "Thank You. Visit Again", width, y, subFont, ink);

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            ImageIO.write(img, "PNG", out);
            return out.toByteArray();
        } catch (Exception ex) {
            printLog("Failed to render bill PNG: " + ex.getMessage());
            return null;
        } finally {
            g.dispose();
        }
    }

    private List<String> wrapText(String text, int maxChars) {
        List<String> out = new ArrayList<>();
        if (text == null || text.isBlank()) {
            out.add("");
            return out;
        }
        String s = text.trim();
        for (int i = 0; i < s.length(); i += maxChars) {
            out.add(s.substring(i, Math.min(s.length(), i + maxChars)));
        }
        return out;
    }

    private void drawCentered(Graphics2D g, String text, int width, int y, Font font, Color color) {
        g.setFont(font);
        g.setColor(color);
        FontMetrics fm = g.getFontMetrics();
        int x = (width - fm.stringWidth(text)) / 2;
        g.drawString(text, Math.max(12, x), y);
    }

    private void drawRight(Graphics2D g, String text, int rightX, int y, Font font, Color color) {
        g.setFont(font);
        g.setColor(color);
        FontMetrics fm = g.getFontMetrics();
        g.drawString(text, rightX - fm.stringWidth(text), y);
    }

    @SuppressWarnings("rawtypes")
    public List getSaleDetails() {
        try {
            List rows = biling.getSaleDetailsSql(jdbcTemplate);
            return rows != null ? rows : List.of();
        } catch (Exception ex) {
            printLog("Failed to fetch sale details: " + ex.getMessage());
            return List.of();
        }
    }

    @SuppressWarnings("rawtypes")
    public List getProfitLoss() {
        try {
            List rows = biling.getProfitLossSql(jdbcTemplate);
            return rows != null ? rows : List.of();
        } catch (Exception ex) {
            printLog("Failed to fetch profit/loss: " + ex.getMessage());
            return List.of();
        }
    }

    @SuppressWarnings("rawtypes")
    public List getStockSummary() {
        try {
            List rows = biling.getStockSummarySql(jdbcTemplate);
            return rows != null ? rows : List.of();
        } catch (Exception ex) {
            printLog("Failed to fetch stock summary: " + ex.getMessage());
            return List.of();
        }
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @Transactional
    public ServiceResponse pushScannedToWeb(Map body, long userId, Object sessionUserTypeObj) {
        try {
            if (sessionUserTypeObj == null) {
                return alertResponse(401, "Alert: Authentication required.", null);
            }
            long sessionUserType;
            try {
                String rawType = sessionUserTypeObj.toString().trim();
                if (rawType.isEmpty()) {
                    return alertResponse(401, "Alert: Session user type is missing.", null);
                }
                sessionUserType = Long.parseLong(rawType);
            } catch (NumberFormatException ex) {
                return alertResponse(401, "Alert: Invalid session user type.", null);
            }

            if (sessionUserType != 2L) {
                Map<String, Object> err = new LinkedHashMap<>();
                err.put("error", "Alert");
                err.put("userType", sessionUserType);
                err.put("userId", userId);
                err.put("message", "Alert: Only M-POS users allowed.");
                return new ServiceResponse(403, err);
            }

            if (userId <= 0L) {
                return alertResponse(400, "Alert: User ID is missing or invalid.", null);
            }

            if (body == null || body.isEmpty()) {
                return alertResponse(400, "Alert: Request body is required.", null);
            }

            if (!body.containsKey("qrCode")) {
                return alertResponse(400, "Alert: Missing required field 'qrCode'.", null);
            }

            Object rawQr = body.get("qrCode");
            if (rawQr == null) {
                return alertResponse(400, "Alert: 'qrCode' cannot be null.", null);
            }
            if (!(rawQr instanceof String || rawQr instanceof Number)) {
                return alertResponse(400, "Alert: 'qrCode' has an unacceptable data type.", null);
            }

            String qrCode = toStr(rawQr);
            if (qrCode == null) {
                return alertResponse(400, "Alert: 'qrCode' cannot be blank.", null);
            }
            if (qrCode.length() > 255) {
                return alertResponse(400, "Alert: 'qrCode' exceeds maximum length of 255.", null);
            }

            if (body.containsKey("userid") && body.get("userid") != null) {
                try {
                    long bodyUserId = Long.parseLong(body.get("userid").toString().trim());
                    if (bodyUserId != userId) {
                        return alertResponse(400, "Alert: 'userid' does not match authenticated session user.", null);
                    }
                } catch (NumberFormatException ex) {
                    return alertResponse(400, "Alert: 'userid' is not a valid number.", null);
                }
            }

            if (body.containsKey("status") && body.get("status") != null) {
                try {
                    int statusVal = Integer.parseInt(body.get("status").toString().trim());
                    if (statusVal != 0) {
                        return alertResponse(400, "Alert: 'status' must be 0 for scanned relay push.", null);
                    }
                } catch (NumberFormatException ex) {
                    return alertResponse(400, "Alert: 'status' is not a valid integer.", null);
                }
            }

            Integer userExists;
            try {
                userExists = jdbcTemplate.queryForObject(
                        "SELECT COUNT(*) FROM user_name WHERE userid = ? AND COALESCE(is_deleted, 0) = 0 AND COALESCE(is_active, 1) = 1",
                        Integer.class,
                        userId
                );
            } catch (DataAccessException ex) {
                return rollbackFailure(500, "Alert: Failed to verify user account.", qrCode, null, ex);
            }
            if (userExists == null || userExists == 0) {
                return alertResponse(400, "Alert: User account does not exist or is inactive: " + userId, null);
            }

            Integer qrExists;
            try {
                qrExists = jdbcTemplate.queryForObject(
                        "SELECT COUNT(*) FROM product WHERE qr_code = ? AND COALESCE(is_deleted, 0) = 0 AND COALESCE(is_active, 1) = 1",
                        Integer.class,
                        qrCode
                );
            } catch (DataAccessException ex) {
                return rollbackFailure(500, "Alert: Failed to verify QR code in product table.", qrCode, null, ex);
            }
            if (qrExists == null || qrExists == 0) {
                return alertResponse(404, "Alert: QR code does not exist in database.", qrCode);
            }

            List existingScans;
            try {
                existingScans = biling.findExistingScan(jdbcTemplate, qrCode, userId);
            } catch (DataAccessException ex) {
                return rollbackFailure(500, "Alert: Failed to check existing scan record.", qrCode, null, ex);
            }
            if (existingScans != null && !existingScans.isEmpty()) {
                return duplicateQrResponse(qrCode, userId);
            }

            Map prodDetails;
            try {
                prodDetails = biling.lookupProductForQrSql(jdbcTemplate, qrCode, body);
            } catch (Exception ex) {
                return rollbackFailure(500, "Alert: Failed to lookup product details for QR code.", qrCode, null, ex);
            }
            if (prodDetails == null || prodDetails.isEmpty() || prodDetails.get("productId") == null) {
                return alertResponse(404, "Alert: Product details not found for QR code in database.", qrCode);
            }

            long nowMillis = System.currentTimeMillis();
            try {
                biling.insertScanRelay(jdbcTemplate, qrCode, nowMillis, userId);
            } catch (DuplicateKeyException ex) {
                return rollbackDuplicateQr(qrCode, userId);
            } catch (DataIntegrityViolationException ex) {
                String msg = rootCauseText(ex).toLowerCase(Locale.ROOT);
                if (msg.contains("duplicate") || msg.contains("uq_scaned_qrcod_qr")) {
                    return rollbackDuplicateQr(qrCode, userId);
                }
                return rollbackFailure(400, "Alert: Invalid reference or constraint while saving QR scan.", qrCode, null, ex);
            } catch (DataAccessException ex) {
                return rollbackFailure(500, "Alert: Database error while inserting into scaned_qrcod.", qrCode, null, ex);
            }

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
        } catch (Exception ex) {
            return rollbackFailure(500, "Alert: Unexpected error while pushing scanned QR.", null, null, ex);
        }
    }

    @SuppressWarnings("rawtypes")
    public ServiceResponse getLatestScannedForWeb(long userId) {
        try {
            if (latestScannedWebItem == null) {
                List pending = biling.fetchPendingScannedSql(jdbcTemplate, userId, 0);
                return (pending == null || pending.isEmpty())
                        ? new ServiceResponse(204, null)
                        : new ServiceResponse(200, pending.get(pending.size() - 1));
            }
            return new ServiceResponse(200, latestScannedWebItem);
        } catch (Exception ex) {
            return alertFailure(500, "Alert: Failed to fetch latest scanned QR.", null, ex);
        }
    }

    @SuppressWarnings("rawtypes")
    public List getPendingScanned(Long userid, Integer status, long fallbackUserId) {
        try {
            long target = (userid != null && userid > 0) ? userid : fallbackUserId;
            printLog("fetchPendingScannedQrcodes for userId: " + target);
            List rows = biling.fetchPendingScannedSql(jdbcTemplate, target, status);
            return rows != null ? rows : List.of();
        } catch (Exception ex) {
            printLog("Failed to fetch pending scanned QRs: " + ex.getMessage());
            return List.of();
        }
    }

    private ServiceResponse rollbackDuplicateQr(String qrCode, long userId) {
        markTransactionRollbackOnly();
        return duplicateQrResponse(qrCode, userId);
    }

    private ServiceResponse duplicateQrResponse(String qrCode, long userId) {
        Map<String, Object> dup = new LinkedHashMap<>();
        dup.put("error", "Alert");
        dup.put("alreadyAdded", true);
        dup.put("qrCode", qrCode);
        dup.put("userid", userId);
        dup.put("message", "Alert: QR code already added.");
        return new ServiceResponse(409, dup);
    }

    private ServiceResponse rollbackAlert(int status, String message, String qrCode, String batchId) {
        markTransactionRollbackOnly();
        return alertResponse(status, message, qrCode, batchId);
    }

    private ServiceResponse rollbackFailure(int status, String prefix, String qrCode, String batchId, Throwable ex) {
        markTransactionRollbackOnly();
        return alertFailure(status, prefix, qrCode, batchId, ex);
    }

    private ServiceResponse alertResponse(int status, String message, String qrCode) {
        return alertResponse(status, message, qrCode, null);
    }

    private ServiceResponse alertResponse(int status, String message, String qrCode, String batchId) {
        Map<String, Object> err = new LinkedHashMap<>();
        err.put("error", "Alert");
        if (qrCode != null && !qrCode.isBlank()) {
            err.put("qrCode", qrCode);
        }
        if (batchId != null && !batchId.isBlank()) {
            err.put("batchId", batchId);
        }
        err.put("message", message);
        return new ServiceResponse(status, err);
    }

    private ServiceResponse alertFailure(int status, String prefix, String qrCode, Throwable ex) {
        return alertFailure(status, prefix, qrCode, null, ex);
    }

    private ServiceResponse alertFailure(int status, String prefix, String qrCode, String batchId, Throwable ex) {
        String detail = rootCauseText(ex);
        String msg = detail.isEmpty() ? prefix : prefix + " (" + detail + ")";
        return alertResponse(status, msg, qrCode, batchId);
    }

    private void markTransactionRollbackOnly() {
        try {
            TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
        } catch (Exception ignored) {
        }
    }

    private static String rootCauseText(Throwable ex) {
        if (ex == null) return "";
        Throwable cur = ex;
        while (cur.getCause() != null && cur.getCause() != cur) {
            cur = cur.getCause();
        }
        String msg = cur.getMessage();
        if (msg == null || msg.isBlank()) return cur.getClass().getSimpleName();
        String compact = msg.replaceAll("\\s+", " ").trim();
        return compact.length() > 180 ? compact.substring(0, 180) + "..." : compact;
    }

    private BigDecimal bd(double d) {
        return BigDecimal.valueOf(d).setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal toStrictBigDecimal(Object v) {
        if (v == null || v instanceof Boolean) return null;
        try {
            if (v instanceof BigDecimal b) return b;
            if (v instanceof Number n) return BigDecimal.valueOf(n.doubleValue());
            String s = v.toString().trim();
            return s.isEmpty() ? null : new BigDecimal(s);
        } catch (Exception ex) {
            return null;
        }
    }

    private Double toStrictPositiveIntLikeDouble(Object v) {
        try {
            if (v instanceof Number n) return n.doubleValue();
            String s = v.toString().trim();
            return s.isEmpty() ? null : Double.parseDouble(s);
        } catch (Exception ex) {
            return null;
        }
    }

    private int toInt(Object v, int def) {
        if (v == null) return def;
        try {
            if (v instanceof Number n) return n.intValue();
            String s = v.toString().trim();
            return s.isEmpty() ? def : Integer.parseInt(s);
        } catch (Exception ex) {
            return def;
        }
    }

    private double toDouble(Object v, double def) {
        if (v == null) return def;
        try {
            if (v instanceof Number n) return n.doubleValue();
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
}
