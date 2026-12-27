package com.coe.service;

import com.coe.entity.biling;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.*;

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
        String code = qrCode != null ? qrCode.trim() : "";
        if (code.isEmpty()) return new ServiceResponse(400, "QR Code required");
        Map row = biling.scanByQrSql(jdbcTemplate, code);
        return row == null ? new ServiceResponse(404, "QR Code not found: " + code) : new ServiceResponse(200, row);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @Transactional
    public ServiceResponse createSale(Map body, Integer actor) {
        Object rawItems = body != null ? body.get("items") : null;
        if (!(rawItems instanceof List itemList) || itemList.isEmpty()) {
            return new ServiceResponse(400, "Scan at least one product before billing.");
        }

        int actorId = actor != null ? actor : 1;
        long billNumber = biling.nextBillNumber(jdbcTemplate, actorId);

        BigDecimal totalAmount = BigDecimal.ZERO;
        BigDecimal totalSaved = BigDecimal.ZERO;
        int totalQty = 0;
        List processedItems = new ArrayList();

        for (Object obj : itemList) {
            if (!(obj instanceof Map item)) continue;

            String qr = toStr(item.get("qrCode"));
            long pid = (long) Math.max(1, Math.round(toDouble(item.get("productId"), 0)));
            int qty = Math.max(1, (int) Math.round(toDouble(item.get("quantity"), 1)));
            String pName = null;
            String batchId = toStr(item.get("batchId"));
            BigDecimal defaultMrp = BigDecimal.ZERO;
            BigDecimal defaultSale = BigDecimal.ZERO;

            if (qr != null) {
                List pRows = biling.findProductByQr(jdbcTemplate, qr);
                if (!pRows.isEmpty()) {
                    Map pr = (Map) pRows.get(0);
                    pid = ((Number) pr.get("product_id")).longValue();
                    pName = String.valueOf(pr.get("product_name"));
                    if (batchId == null && pr.get("batch_id") != null) batchId = String.valueOf(pr.get("batch_id")).trim();
                    defaultMrp = bd(toDouble(pr.get("mrp"), 0.0));
                    defaultSale = bd(toDouble(pr.get("sale_amount"), 0.0));
                }
            }

            List mRows = biling.findProductMasterById(jdbcTemplate, pid);
            if (mRows.isEmpty()) return new ServiceResponse(400, "Product not found in product_master: " + pid);
            if (pName == null) pName = String.valueOf(((Map) mRows.get(0)).get("product_name"));

            BigDecimal mrp = bd(toDouble(item.get("mrp"), defaultMrp.doubleValue()));
            BigDecimal salePrice = bd(toDouble(item.get("salePrice"), defaultSale.doubleValue()));
            BigDecimal purchPrice = BigDecimal.ZERO;

            List bRows = biling.findActiveBatchForProduct(jdbcTemplate, pid);
            if (!bRows.isEmpty()) {
                Map br = (Map) bRows.get(0);
                batchId = String.valueOf(br.get("batch_id")).trim();
                purchPrice = bd(toDouble(br.get("purchase_price"), 0.0));
                double nextAvail = Math.max(0.0, toDouble(br.get("quantity_available"), 0.0) - qty);
                biling.decrementBatchQty(jdbcTemplate, batchId, nextAvail, nextAvail <= 0 ? "EMPTY" : "ACTIVE");
            }

            if (qr != null) biling.markScannedQrConsumed(jdbcTemplate, qr);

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
        biling.insertSaleHeader(jdbcTemplate, billNumber, billTs, totalAmount, actorId);

        for (Object itemObj : processedItems) {
            if (itemObj instanceof Map pi) biling.insertSaleDetail(jdbcTemplate, billNumber, pi, actorId);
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

    @SuppressWarnings("rawtypes")
    public List getSaleDetails() {
        return biling.getSaleDetailsSql(jdbcTemplate);
    }

    @SuppressWarnings("rawtypes")
    public List getProfitLoss() {
        return biling.getProfitLossSql(jdbcTemplate);
    }

    @SuppressWarnings("rawtypes")
    public List getStockSummary() {
        return biling.getStockSummarySql(jdbcTemplate);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @Transactional
    public ServiceResponse pushScannedToWeb(Map body, long userId, Object sessionUserTypeObj) {
        if (sessionUserTypeObj == null) return new ServiceResponse(401, Map.of("error", "Authentication required"));
        long sessionUserType = Long.parseLong(sessionUserTypeObj.toString().trim());
        if (sessionUserType != 2L) {
            return new ServiceResponse(403, Map.of("userType", sessionUserType, "userId", userId, "message", "Only M-POS users allowed"));
        }
        Map safeBody = body != null ? body : Map.of();
        String qrCode = toStr(safeBody.get("qrCode"));
        if (qrCode == null) qrCode = toStr(safeBody.get("productId"));
        if (qrCode == null) qrCode = toStr(safeBody.get("q_rcode"));
        if (qrCode == null) return new ServiceResponse(400, Map.of("message", "qrCode is required"));

        if (!biling.findExistingScan(jdbcTemplate, qrCode, userId).isEmpty()) {
            return new ServiceResponse(409, Map.of("alreadyAdded", true, "qrCode", qrCode, "userid", userId, "message", "already added"));
        }

        long nowMillis = System.currentTimeMillis();
        biling.insertScanRelay(jdbcTemplate, qrCode, nowMillis, userId);
        Map prodDetails = biling.lookupProductForQrSql(jdbcTemplate, qrCode, safeBody);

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
            List pending = biling.fetchPendingScannedSql(jdbcTemplate, userId, 0);
            return pending.isEmpty() ? new ServiceResponse(204, null) : new ServiceResponse(200, pending.get(pending.size() - 1));
        }
        return new ServiceResponse(200, latestScannedWebItem);
    }

    @SuppressWarnings("rawtypes")
    public List getPendingScanned(Long userid, Integer status, long fallbackUserId) {
        printLog("fetchPendingScannedQrcodes for userId: " + (userid != null ? userid : fallbackUserId));
        return biling.fetchPendingScannedSql(jdbcTemplate, userid != null ? userid : fallbackUserId, status);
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
}