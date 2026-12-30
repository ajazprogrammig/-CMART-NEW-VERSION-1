package com.coe.entity;

import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.util.*;

import static com.coe.util.Common.GetMaxRow;
import static com.coe.util.Common.printLog;

public class biling {

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static Map scanByQrSql(JdbcTemplate jdbcTemplate, String code) {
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
        return rows.isEmpty() ? null : (Map) rows.get(0);
    }

    public static long nextBillNumber(JdbcTemplate jdbcTemplate, int actorId) {
        jdbcTemplate.update("INSERT IGNORE INTO bill_counter (id, last_bill_number, created_by) VALUES (1, 0, ?)", actorId);
        jdbcTemplate.update("UPDATE bill_counter SET last_bill_number = last_bill_number + 1 WHERE id = 1");
        Long billNumObj = jdbcTemplate.queryForObject("SELECT last_bill_number FROM bill_counter WHERE id = 1", Long.class);
        return billNumObj != null ? billNumObj : 1L;
    }

    @SuppressWarnings("rawtypes")
    public static List findProductByQr(JdbcTemplate jdbcTemplate, String qr) {
        return jdbcTemplate.queryForList(
                "SELECT product_id, product_name, batch_id, mrp, sale_amount FROM product WHERE TRIM(qr_code) = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1",
                qr);
    }

    @SuppressWarnings("rawtypes")
    public static List findProductMasterById(JdbcTemplate jdbcTemplate, long pid) {
        return jdbcTemplate.queryForList(
                "SELECT product_name FROM product_master WHERE product_id = ? AND COALESCE(is_deleted, 0) = 0", pid);
    }

    @SuppressWarnings("rawtypes")
    public static List findActiveBatchForProduct(JdbcTemplate jdbcTemplate, long pid) {
        return jdbcTemplate.queryForList(
                "SELECT batch_id, purchase_price, quantity_available FROM product_batch WHERE product_id = ? AND quantity_available > 0 AND COALESCE(is_deleted, 0) = 0 ORDER BY created_at ASC LIMIT 1",
                pid);
    }

    @SuppressWarnings("rawtypes")
    public static List findBatchById(JdbcTemplate jdbcTemplate, String batchId) {
        return jdbcTemplate.queryForList(
                "SELECT batch_id, purchase_price, quantity_available, batch_status, is_active, is_deleted FROM product_batch WHERE batch_id = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1",
                batchId);
    }

    public static void decrementBatchQty(JdbcTemplate jdbcTemplate, String batchId, double nextAvail, String nextStatus) {
        jdbcTemplate.update(
                "UPDATE product_batch SET quantity_available = ?, batch_status = ?, updated_at = NOW() WHERE batch_id = ?",
                nextAvail, nextStatus, batchId);
    }

    public static void markScannedQrConsumed(JdbcTemplate jdbcTemplate, String qr, int actorId) {
        jdbcTemplate.update(
                "UPDATE scaned_qrcod SET status = 1 WHERE TRIM(q_rcode) = ? AND created_by = ? AND status = 0",
                qr, actorId);
    }


    @SuppressWarnings("rawtypes")
    public static List findBillImageByNumber(JdbcTemplate jdbcTemplate, long billNumber) {
        return jdbcTemplate.queryForList(
                "SELECT bill_number, bill_image FROM sale WHERE bill_number = ? LIMIT 1",
                billNumber
        );
    }


    public static void insertSaleHeader(JdbcTemplate jdbcTemplate,
                                        long billNumber,
                                        Timestamp billTs,
                                        BigDecimal totalAmount,
                                        byte[] billImage,
                                        int actorId) {
        jdbcTemplate.update(
                "INSERT INTO sale (bill_number, bill_date, total_amount, bill_image, created_by) VALUES (?, ?, ?, ?, ?)",
                billNumber, billTs, totalAmount, billImage, actorId
        );
    }



    @SuppressWarnings("rawtypes")
    public static void insertSaleDetail(JdbcTemplate jdbcTemplate, long billNumber, Map pi, int actorId) {
        jdbcTemplate.update("""
                INSERT INTO sale_details (bill_number, product_id, product_name, mrp, sale_price,
                purchase_price, quantity, line_total, profit_loss, created_by, batch_id, qr_code)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                billNumber, pi.get("productId"), pi.get("productName"), pi.get("mrp"), pi.get("salePrice"),
                pi.get("purchasePrice"), pi.get("quantity"), pi.get("lineTotal"), pi.get("profitLoss"),
                actorId, pi.get("batchId"), pi.get("qrCode"));
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static List getSaleDetailsSql(JdbcTemplate jdbcTemplate) {
        List rows = new ArrayList();
        jdbcTemplate.query("""
                SELECT sd.id, sd.bill_number, s.bill_date, sd.product_id, sd.product_name,
                       sd.mrp, sd.sale_price, sd.quantity, sd.line_total, s.total_amount
                FROM sale_details sd JOIN sale s ON s.bill_number = sd.bill_number ORDER BY sd.id DESC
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
    public static List getProfitLossSql(JdbcTemplate jdbcTemplate) {
        final int MAX_ROWS = Math.max(1, Math.min(GetMaxRow(), 200));
        printLog("MAX_ROWS = " + MAX_ROWS + ".......");

        String sql = """
            SELECT sd.bill_number,
                   s.bill_date,
                   sd.product_id,
                   sd.product_name,
                   sd.quantity,
                   sd.purchase_price,
                   sd.sale_price,
                   sd.line_total,
                   (sd.purchase_price * sd.quantity) AS total_cost,
                   sd.profit_loss
            FROM sale_details sd
            INNER JOIN sale s
                    ON s.bill_number = sd.bill_number
            ORDER BY sd.id DESC
            LIMIT ?
            """;

        List rows = new ArrayList<>(MAX_ROWS);
        jdbcTemplate.query(sql, rs -> {
            if (rows.size() >= MAX_ROWS) {
                return;
            }
            Map<String, Object> m = new LinkedHashMap<>();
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
        }, MAX_ROWS);
        return rows;
    }


    @SuppressWarnings({"rawtypes", "unchecked"})
    public static List getStockSummarySql(JdbcTemplate jdbcTemplate) {
        final int MAX_ROWS = Math.max(1, Math.min(GetMaxRow(), 200));
        printLog("MAX_ROWS = " + MAX_ROWS + ".......");

        String sql = """
            SELECT pm.product_id,
                   pm.product_name,
                   COALESCE(p_agg.mrp, 0) AS mrp,
                   COALESCE(p_agg.sale_price, 0) AS sale_price,
                   COALESCE(b_agg.received_qty, 0) AS received_qty,
                   COALESCE(b_agg.available_qty, 0) AS available_qty,
                   COALESCE(b_agg.damaged_qty, 0) AS damaged_qty,
                   COALESCE(b_agg.stock_value, 0) AS stock_value
            FROM product_master pm
            LEFT JOIN (
                SELECT product_id,
                       MAX(mrp) AS mrp,
                       MAX(sale_amount) AS sale_price
                FROM product
                WHERE is_deleted = 0
                GROUP BY product_id
            ) p_agg ON p_agg.product_id = pm.product_id
            LEFT JOIN (
                SELECT product_id,
                       SUM(quantity_received) AS received_qty,
                       SUM(quantity_available) AS available_qty,
                       SUM(quantity_damaged) AS damaged_qty,
                       SUM(quantity_available * purchase_price) AS stock_value
                FROM product_batch
                WHERE is_deleted = 0
                GROUP BY product_id
            ) b_agg ON b_agg.product_id = pm.product_id
            WHERE pm.is_deleted = 0
            ORDER BY pm.product_id DESC
            LIMIT ?
            """;

        List rows = new ArrayList<>(MAX_ROWS);
        jdbcTemplate.query(sql, rs -> {
            if (rows.size() >= MAX_ROWS) {
                return;
            }
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("productId", rs.getLong("product_id"));
            m.put("productName", rs.getString("product_name"));
            m.put("mrp", rs.getBigDecimal("mrp"));
            m.put("salePrice", rs.getBigDecimal("sale_price"));
            m.put("quantityReceived", rs.getBigDecimal("received_qty"));
            m.put("quantityAvailable", rs.getBigDecimal("available_qty"));
            m.put("quantityDamaged", rs.getBigDecimal("damaged_qty"));
            m.put("stockValue", rs.getBigDecimal("stock_value"));
            rows.add(m);
        }, MAX_ROWS);
        return rows;
    }


    @SuppressWarnings("rawtypes")
    public static List findExistingScan(JdbcTemplate jdbcTemplate, String qrCode, long userId) {
        return jdbcTemplate.queryForList(
                "SELECT id FROM scaned_qrcod WHERE TRIM(q_rcode) = ? AND created_by = ? AND status = 0 LIMIT 1",
                qrCode, userId);
    }

    public static void insertScanRelay(JdbcTemplate jdbcTemplate, String qrCode, long nowMillis, long userId) {
        jdbcTemplate.update(
                "INSERT INTO scaned_qrcod (q_rcode, date_time, status, created_by) VALUES (?, ?, 0, ?)",
                qrCode, nowMillis, userId);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static List fetchPendingScannedSql(JdbcTemplate jdbcTemplate, Long userid, Integer status) {
        List result = new ArrayList();
        int targetStatus = status != null ? status : 0;
        jdbcTemplate.query("""
                SELECT s.id, TRIM(s.q_rcode) AS qr_code, s.date_time, s.status, s.created_by,
                       p.product_id, p.product_name, p.mrp, p.sale_amount
                FROM scaned_qrcod s
                LEFT JOIN product p ON TRIM(p.qr_code) = TRIM(s.q_rcode) AND COALESCE(p.is_deleted, 0) <> 1
                WHERE s.created_by = ? AND s.status = ? ORDER BY s.id ASC
                """, rs -> {
            String code = rs.getString("qr_code");
            if (code == null || code.trim().isEmpty()) return;
            Map item = new LinkedHashMap();
            item.put("scanId", rs.getLong("id"));
            item.put("qrCode", code.trim());
            item.put("dateTime", rs.getLong("date_time"));
            item.put("status", rs.getInt("status"));
            item.put("userid", rs.getLong("created_by"));
            item.put("productId", rs.getLong("product_id"));
            item.put("productName", rs.getString("product_name"));
            item.put("mrp", rs.getBigDecimal("mrp"));
            item.put("salePrice", rs.getBigDecimal("sale_amount"));
            item.put("quantity", 1);
            result.add(item);
        }, userid, targetStatus);
        return result;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static Map lookupProductForQrSql(JdbcTemplate jdbcTemplate, String qrCode, Map body) {
        Map out = new LinkedHashMap();
        out.put("productId", body != null && body.get("productId") != null ? body.get("productId") : qrCode);
        out.put("productName", body != null && body.get("productName") != null ? body.get("productName").toString().trim() : ("QR-" + qrCode));
        out.put("mrp", body != null && body.get("mrp") != null ? body.get("mrp") : BigDecimal.ZERO);
        out.put("salePrice", body != null && body.get("salePrice") != null ? body.get("salePrice") : BigDecimal.ZERO);
        jdbcTemplate.query("""
                SELECT product_id, product_name, mrp, sale_amount
                FROM product WHERE TRIM(qr_code) = ? AND COALESCE(is_deleted, 0) <> 1 LIMIT 1
                """, rs -> {
            out.put("productId", rs.getLong("product_id"));
            if (rs.getString("product_name") != null) out.put("productName", rs.getString("product_name"));
            if (rs.getBigDecimal("mrp") != null) out.put("mrp", rs.getBigDecimal("mrp"));
            if (rs.getBigDecimal("sale_amount") != null) out.put("salePrice", rs.getBigDecimal("sale_amount"));
        }, qrCode);
        return out;
    }
}
