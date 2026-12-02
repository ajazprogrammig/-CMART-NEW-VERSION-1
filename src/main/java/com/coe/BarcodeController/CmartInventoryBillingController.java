package com.coe.BarcodeController;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Query;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
@CrossOrigin(origins = "*")
public class CmartInventoryBillingController {

    @PersistenceContext
    private EntityManager em;

    @SuppressWarnings({"rawtypes", "unchecked"})
    @GetMapping("/api/inventory-products")
    public List getProducts() {
        String sql = "SELECT p.product_id, p.qr_code, p.product_name, p.category, p.brand, " +
                "b.supplier_name, b.invoice_no, p.batch_id, b.purchase_price, p.mrp, p.sale_amount, " +
                "COALESCE(b.quantity_available, 0) AS qty_avail, p.created_datetime " +
                "FROM product p " +
                "LEFT JOIN product_batch b ON b.batch_id = p.batch_id " +
                "WHERE COALESCE(p.is_deleted, 0) = 0 " +
                "ORDER BY p.created_datetime DESC, p.qr_code DESC";
        List<Object[]> rows = em.createNativeQuery(sql).getResultList();
        List list = new ArrayList();
        for (Object[] r : rows) {
            Map m = new LinkedHashMap();
            m.put("productId", r[0]);
            m.put("qrCode", r[1]);
            m.put("productName", r[2]);
            m.put("categoryName", r[3]);
            m.put("brandName", r[4]);
            m.put("supplierName", r[5]);
            m.put("invoiceNo", r[6]);
            m.put("batchId", r[7]);
            m.put("purchaseAmount", r[8]);
            m.put("mrp", r[9]);
            m.put("saleAmount", r[10]);
            m.put("stockQty", r[11]);
            m.put("createdDatetime", r[12]);
            list.add(m);
        }
        return list;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @PostMapping("/api/inventory-products/batch")
    @Transactional
    public ResponseEntity<?> createProducts(@RequestBody Map body, HttpSession session) {
        String name = toStr(body.get("productName"));
        if (name == null) {
            return ResponseEntity.badRequest().body("Product Name is required.");
        }

        int qty = Math.max(1, (int) Math.round(toDouble(body.get("numberOfProduct"), toDouble(body.get("stockQty"), 1.0))));
        BigDecimal purchaseAmt = bd(toDouble(body.get("purchaseAmount"), 0.0));
        BigDecimal profitPct = bd(toDouble(body.get("profitPercentage"), 0.0));
        BigDecimal mrp = bd(toDouble(body.get("mrp"),
                purchaseAmt.add(purchaseAmt.multiply(profitPct).divide(bd(100.0), 2, RoundingMode.HALF_UP)).doubleValue()));
        BigDecimal discountPct = bd(toDouble(body.get("discountPercentage"), 0.0));
        BigDecimal saleAmt = bd(toDouble(body.get("saleAmount"), toDouble(body.get("salePrice"),
                mrp.subtract(mrp.multiply(discountPct).divide(bd(100.0), 2, RoundingMode.HALF_UP)).max(BigDecimal.ZERO).doubleValue())));

        String categoryName = toStr(body.get("categoryName"));
        String brandName = toStr(body.get("brandName"));
        String supplierName = toStr(body.get("supplierName"));
        String invoiceNo = toStr(body.get("invoiceNo"));
        Date purchaseDate = parseDate(body.get("purchaseDateTime"));
        Date mfgDate = parseDate(body.get("manufacturingDateTime"));
        Date expDate = parseDate(body.get("expiryDateTime"));
        String actor = resolveActor(session);
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());
        String stamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"));

        Long supplierId = findSupplierId(supplierName);

        em.createNativeQuery(
                        "INSERT INTO product_master (product_name, active) VALUES (:pName, 1) " +
                                "ON DUPLICATE KEY UPDATE active = 1")
                .setParameter("pName", name)
                .executeUpdate();

        long productId = ((Number) em.createNativeQuery(
                        "SELECT product_id FROM product_master WHERE product_name = :pName LIMIT 1")
                .setParameter("pName", name)
                .getSingleResult()).longValue();

        BigDecimal qtyDec = BigDecimal.valueOf(qty).setScale(3, RoundingMode.HALF_UP);

        List<Object[]> recentBatchRows = em.createNativeQuery(
                        "SELECT b.batch_id, b.product_id " +
                                "FROM product_batch b " +
                                "WHERE b.product_id = :pid " +
                                "AND COALESCE(b.supplier_name, '') = COALESCE(:supName, '') " +
                                "AND COALESCE(b.invoice_no, '') = COALESCE(:invNo, '') " +
                                "AND b.purchase_price = :purchPrice " +
                                "AND b.selling_price = :sellPrice " +
                                "AND b.quantity_received = :qtyRec " +
                                "AND b.created_at >= (NOW() - INTERVAL 10 SECOND) " +
                                "ORDER BY b.created_at DESC LIMIT 1")
                .setParameter("pid", productId)
                .setParameter("supName", supplierName)
                .setParameter("invNo", invoiceNo)
                .setParameter("purchPrice", purchaseAmt)
                .setParameter("sellPrice", saleAmt)
                .setParameter("qtyRec", qtyDec)
                .getResultList();

        if (!recentBatchRows.isEmpty()) {
            String existingBatchId = String.valueOf(recentBatchRows.get(0)[0]);
            List<Object[]> existingProds = em.createNativeQuery(
                            "SELECT product_id, batch_id, qr_code, product_name, mrp, sale_amount " +
                                    "FROM product WHERE batch_id = :bid ORDER BY qr_code ASC")
                    .setParameter("bid", existingBatchId)
                    .getResultList();

            List reused = new ArrayList();
            for (Object[] pr : existingProds) {
                Map row = new LinkedHashMap();
                row.put("productId", pr[0]);
                row.put("batchId", pr[1]);
                row.put("qrCode", pr[2]);
                row.put("productName", pr[3]);
                row.put("supplierName", supplierName);
                row.put("invoiceNo", invoiceNo);
                row.put("mrp", pr[4]);
                row.put("saleAmount", pr[5]);
                row.put("quantity", qty);
                reused.add(row);
            }
            return ResponseEntity.ok(reused);
        }

        String batchId = "BATCH-" + stamp + "-" + productId;

        Query insBatch = em.createNativeQuery(
                "INSERT INTO product_batch (batch_id, product_id, supplier_id, supplier_name, purchase_date, manufacturing_date, expiry_date, " +
                        "purchase_price, mrp, selling_price, quantity_received, quantity_available, quantity_damaged, invoice_no, batch_status, created_by, created_at, updated_at) " +
                        "VALUES (:bid, :pid, :supId, :supName, :pDate, :mDate, :eDate, :purchPrice, :mrp, :sellPrice, :qtyRec, :qtyAvail, 0.000, :invNo, 'ACTIVE', :actor, :nowTs, :nowTs)");
        insBatch.setParameter("bid", batchId);
        insBatch.setParameter("pid", productId);
        insBatch.setParameter("supId", supplierId);
        insBatch.setParameter("supName", supplierName);
        insBatch.setParameter("pDate", purchaseDate);
        insBatch.setParameter("mDate", mfgDate);
        insBatch.setParameter("eDate", expDate);
        insBatch.setParameter("purchPrice", purchaseAmt);
        insBatch.setParameter("mrp", mrp);
        insBatch.setParameter("sellPrice", saleAmt);
        insBatch.setParameter("qtyRec", qtyDec);
        insBatch.setParameter("qtyAvail", qtyDec);
        insBatch.setParameter("invNo", invoiceNo);
        insBatch.setParameter("actor", actor);
        insBatch.setParameter("nowTs", now);
        insBatch.executeUpdate();

        String customQr = toStr(body.get("qrCode"));
        List created = new ArrayList();

        for (int i = 1; i <= qty; i++) {
            String uniqueQr = (qty == 1 && customQr != null)
                    ? customQr
                    : String.format("%s%03d%03d", stamp, (int) (Math.random() * 900) + 100, i);
            byte[] qrBytes = uniqueQr.getBytes(StandardCharsets.UTF_8);

            Query insProd = em.createNativeQuery(
                    "INSERT INTO product (product_id, batch_id, created_by, created_datetime, is_active, is_deleted, price_1, price_2, " +
                            "product_name, qr_code, qr_image, discount_percent, mrp, nop, profit_percent, purchase_amount, sale_amount, category, brand) " +
                            "VALUES (:pid, :bid, :createdBy, :createdDt, 1, 0, :price1, :price2, :pName, :qrCode, :qrImg, :discPct, :mrp, :nop, :profPct, :purchAmt, :saleAmt, :cat, :brand)");
            insProd.setParameter("pid", productId);
            insProd.setParameter("bid", batchId);
            insProd.setParameter("createdBy", actor);
            insProd.setParameter("createdDt", now);
            insProd.setParameter("price1", purchaseAmt);
            insProd.setParameter("price2", saleAmt);
            insProd.setParameter("pName", name);
            insProd.setParameter("qrCode", uniqueQr);
            insProd.setParameter("qrImg", qrBytes);
            insProd.setParameter("discPct", discountPct);
            insProd.setParameter("mrp", mrp);
            insProd.setParameter("nop", 1);
            insProd.setParameter("profPct", profitPct);
            insProd.setParameter("purchAmt", purchaseAmt);
            insProd.setParameter("saleAmt", saleAmt);
            insProd.setParameter("cat", categoryName);
            insProd.setParameter("brand", brandName);
            insProd.executeUpdate();

            Map row = new LinkedHashMap();
            row.put("productId", productId);
            row.put("batchId", batchId);
            row.put("qrCode", uniqueQr);
            row.put("productName", name);
            row.put("supplierName", supplierName);
            row.put("invoiceNo", invoiceNo);
            row.put("mrp", mrp);
            row.put("saleAmount", saleAmt);
            row.put("quantity", qty);
            created.add(row);
        }

        return ResponseEntity.ok(created);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @GetMapping("/api/inventory-products/scan/{qrCode}")
    public ResponseEntity<?> scanByQr(@PathVariable String qrCode) {
        String code = qrCode != null ? qrCode.trim() : "";
        if (code.isEmpty()) return ResponseEntity.badRequest().body("QR Code required");

        String sql = "SELECT p.product_id, p.qr_code, p.product_name, p.mrp, p.sale_amount, " +
                "b.batch_id, b.purchase_price, COALESCE(b.quantity_available, 0) " +
                "FROM product p " +
                "LEFT JOIN product_batch b ON b.batch_id = p.batch_id " +
                "WHERE TRIM(p.qr_code) = :qr AND COALESCE(p.is_deleted, 0) <> 1 " +
                "ORDER BY b.created_at DESC LIMIT 1";
        List<Object[]> rows = em.createNativeQuery(sql).setParameter("qr", code).getResultList();
        if (rows.isEmpty()) {
            return ResponseEntity.status(404).body("QR Code not found: " + code);
        }
        Object[] r = rows.get(0);
        Map m = new LinkedHashMap();
        m.put("productId", r[0]);
        m.put("qrCode", r[1]);
        m.put("productName", r[2]);
        m.put("mrp", r[3]);
        m.put("salePrice", r[4]);
        m.put("batchId", r[5]);
        m.put("purchasePrice", r[6]);
        m.put("availableQty", r[7]);
        return ResponseEntity.ok(m);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @PostMapping("/api/sales")
    @Transactional
    public ResponseEntity<?> createSale(@RequestBody Map body, HttpSession session) {
        Object rawItems = body.get("items");
        if (!(rawItems instanceof List)) {
            return ResponseEntity.badRequest().body("Scan at least one product before billing.");
        }
        List itemList = (List) rawItems;
        if (itemList.isEmpty()) {
            return ResponseEntity.badRequest().body("Scan at least one product before billing.");
        }

        em.createNativeQuery("INSERT IGNORE INTO bill_counter (id, last_bill_number) VALUES (1, 0)").executeUpdate();
        em.createNativeQuery("UPDATE bill_counter SET last_bill_number = last_bill_number + 1 WHERE id = 1").executeUpdate();
        long billNumber = ((Number) em.createNativeQuery("SELECT last_bill_number FROM bill_counter WHERE id = 1").getSingleResult()).longValue();

        BigDecimal totalAmount = BigDecimal.ZERO;
        BigDecimal totalSaved = BigDecimal.ZERO;
        int totalQty = 0;
        List processedItems = new ArrayList();

        for (Object obj : itemList) {
            if (!(obj instanceof Map)) continue;
            Map item = (Map) obj;
            String qr = toStr(item.get("qrCode"));
            long pid = (long) Math.max(1, Math.round(toDouble(item.get("productId"), 0)));
            int qty = Math.max(1, (int) Math.round(toDouble(item.get("quantity"), 1)));

            String pName = null;
            BigDecimal defaultMrp = BigDecimal.ZERO;
            BigDecimal defaultSale = BigDecimal.ZERO;

            if (qr != null) {
                List<Object[]> pRows = em.createNativeQuery(
                                "SELECT product_id, product_name, mrp, sale_amount FROM product WHERE TRIM(qr_code) = :qr LIMIT 1")
                        .setParameter("qr", qr).getResultList();
                if (!pRows.isEmpty()) {
                    pid = ((Number) pRows.get(0)[0]).longValue();
                    pName = String.valueOf(pRows.get(0)[1]);
                    defaultMrp = bd(toDouble(pRows.get(0)[2], 0.0));
                    defaultSale = bd(toDouble(pRows.get(0)[3], 0.0));
                }
            }

            List<Object[]> mRows = em.createNativeQuery("SELECT product_name FROM product_master WHERE product_id = :pid")
                    .setParameter("pid", pid).getResultList();
            if (mRows.isEmpty()) {
                return ResponseEntity.badRequest().body("Product not found in product_master: " + pid);
            }
            if (pName == null) {
                pName = String.valueOf(mRows.get(0)[0]);
            }

            BigDecimal mrp = bd(toDouble(item.get("mrp"), defaultMrp.doubleValue()));
            BigDecimal salePrice = bd(toDouble(item.get("salePrice"), defaultSale.doubleValue()));

            BigDecimal purchPrice = BigDecimal.ZERO;
            List<Object[]> bRows = em.createNativeQuery(
                            "SELECT batch_id, purchase_price, quantity_available FROM product_batch WHERE product_id = :pid AND quantity_available > 0 ORDER BY created_at ASC LIMIT 1")
                    .setParameter("pid", pid).getResultList();
            if (!bRows.isEmpty()) {
                String bid = String.valueOf(bRows.get(0)[0]);
                purchPrice = bd(toDouble(bRows.get(0)[1], 0.0));
                double avail = toDouble(bRows.get(0)[2], 0.0);
                double nextAvail = Math.max(0.0, avail - qty);
                String nextStatus = nextAvail <= 0 ? "EMPTY" : "ACTIVE";
                em.createNativeQuery("UPDATE product_batch SET quantity_available = :avail, batch_status = :st WHERE batch_id = :bid")
                        .setParameter("avail", nextAvail)
                        .setParameter("st", nextStatus)
                        .setParameter("bid", bid)
                        .executeUpdate();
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

        em.createNativeQuery("INSERT INTO sale (bill_number, bill_date, total_amount) VALUES (:bn, :bdt, :tot)")
                .setParameter("bn", billNumber)
                .setParameter("bdt", billTs)
                .setParameter("tot", totalAmount)
                .executeUpdate();

        for (Object itemObj : processedItems) {
            if (!(itemObj instanceof Map)) continue;
            Map pi = (Map) itemObj;
            Query insDet = em.createNativeQuery(
                    "INSERT INTO sale_details (bill_number, product_id, product_name, mrp, sale_price, purchase_price, quantity, line_total, profit_loss) " +
                            "VALUES (:bn, :pid, :pname, :mrp, :sprice, :pprice, :qty, :ltot, :pl)");
            insDet.setParameter("bn", billNumber);
            insDet.setParameter("pid", pi.get("productId"));
            insDet.setParameter("pname", pi.get("productName"));
            insDet.setParameter("mrp", pi.get("mrp"));
            insDet.setParameter("sprice", pi.get("salePrice"));
            insDet.setParameter("pprice", pi.get("purchasePrice"));
            insDet.setParameter("qty", pi.get("quantity"));
            insDet.setParameter("ltot", pi.get("lineTotal"));
            insDet.setParameter("pl", pi.get("profitLoss"));
            insDet.executeUpdate();
        }

        Map resp = new LinkedHashMap();
        resp.put("billNumber", billNumber);
        resp.put("billDate", billTs.toLocalDateTime().toString());
        resp.put("cashier", resolveActor(session));
        resp.put("totalAmount", totalAmount);
        resp.put("totalSaved", totalSaved);
        resp.put("totalQty", totalQty);
        resp.put("itemCount", processedItems.size());
        resp.put("items", processedItems);
        return ResponseEntity.ok(resp);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @GetMapping("/api/sales")
    public List getSaleDetails() {
        String sql = "SELECT sd.id, sd.bill_number, s.bill_date, sd.product_id, sd.product_name, " +
                "sd.mrp, sd.sale_price, sd.quantity, sd.line_total, s.total_amount " +
                "FROM sale_details sd " +
                "JOIN sale s ON s.bill_number = sd.bill_number " +
                "ORDER BY sd.id DESC";
        List<Object[]> rows = em.createNativeQuery(sql).getResultList();
        List list = new ArrayList();
        for (Object[] r : rows) {
            Map m = new LinkedHashMap();
            m.put("id", r[0]);
            m.put("billNumber", r[1]);
            m.put("billDate", r[2]);
            m.put("productId", r[3]);
            m.put("productName", r[4]);
            m.put("mrp", r[5]);
            m.put("salePrice", r[6]);
            m.put("quantity", r[7]);
            m.put("lineTotal", r[8]);
            m.put("billTotal", r[9]);
            list.add(m);
        }
        return list;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @GetMapping("/api/profit-loss")
    public List getProfitLoss() {
        String sql = "SELECT sd.bill_number, s.bill_date, sd.product_id, sd.product_name, sd.quantity, " +
                "sd.purchase_price, sd.sale_price, sd.line_total, " +
                "(sd.purchase_price * sd.quantity) AS total_cost, sd.profit_loss " +
                "FROM sale_details sd " +
                "JOIN sale s ON s.bill_number = sd.bill_number " +
                "ORDER BY sd.id DESC";
        List<Object[]> rows = em.createNativeQuery(sql).getResultList();
        List list = new ArrayList();
        for (Object[] r : rows) {
            Map m = new LinkedHashMap();
            m.put("billNumber", r[0]);
            m.put("billDate", r[1]);
            m.put("productId", r[2]);
            m.put("productName", r[3]);
            m.put("quantity", r[4]);
            m.put("purchasePrice", r[5]);
            m.put("salePrice", r[6]);
            m.put("saleTotal", r[7]);
            m.put("costTotal", r[8]);
            m.put("profitLoss", r[9]);
            list.add(m);
        }
        return list;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @GetMapping("/api/stock")
    public List getStockSummary() {
        String sql = "SELECT pm.product_id, pm.product_name, " +
                "COALESCE(MAX(p.mrp), 0) AS mrp, COALESCE(MAX(p.sale_amount), 0) AS sale_price, " +
                "COALESCE(SUM(b.quantity_received), 0) AS received_qty, " +
                "COALESCE(SUM(b.quantity_available), 0) AS available_qty, " +
                "COALESCE(SUM(b.quantity_damaged), 0) AS damaged_qty, " +
                "COALESCE(SUM(b.quantity_available * b.purchase_price), 0) AS stock_value " +
                "FROM product_master pm " +
                "LEFT JOIN product p ON p.product_id = pm.product_id " +
                "LEFT JOIN product_batch b ON b.product_id = pm.product_id " +
                "GROUP BY pm.product_id, pm.product_name " +
                "ORDER BY pm.product_id DESC";
        List<Object[]> rows = em.createNativeQuery(sql).getResultList();
        List list = new ArrayList();
        for (Object[] r : rows) {
            Map m = new LinkedHashMap();
            m.put("productId", r[0]);
            m.put("productName", r[1]);
            m.put("mrp", r[2]);
            m.put("salePrice", r[3]);
            m.put("quantityReceived", r[4]);
            m.put("quantityAvailable", r[5]);
            m.put("quantityDamaged", r[6]);
            m.put("stockValue", r[7]);
            list.add(m);
        }
        return list;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @GetMapping("/api/batches")
    public List getBatches() {
        String sql = "SELECT b.batch_id, b.product_id, pm.product_name, b.supplier_name, b.invoice_no, " +
                "b.purchase_date, b.manufacturing_date, b.expiry_date, b.purchase_price, b.selling_price, " +
                "b.quantity_received, b.quantity_available, b.batch_status " +
                "FROM product_batch b " +
                "LEFT JOIN product_master pm ON pm.product_id = b.product_id " +
                "ORDER BY b.created_at DESC";
        List<Object[]> rows = em.createNativeQuery(sql).getResultList();
        List list = new ArrayList();
        for (Object[] r : rows) {
            Map m = new LinkedHashMap();
            m.put("batchId", r[0]);
            m.put("productId", r[1]);
            m.put("productName", r[2]);
            m.put("supplierName", r[3]);
            m.put("invoiceNo", r[4]);
            m.put("purchaseDate", r[5]);
            m.put("manufacturingDate", r[6]);
            m.put("expiryDate", r[7]);
            m.put("purchasePrice", r[8]);
            m.put("sellingPrice", r[9]);
            m.put("quantityReceived", r[10]);
            m.put("quantityAvailable", r[11]);
            m.put("batchStatus", r[12]);
            list.add(m);
        }
        return list;
    }

    @SuppressWarnings("rawtypes")
    private Long findSupplierId(String supplierName) {
        if (supplierName == null || supplierName.isBlank()) return null;
        try {
            List rows = em.createNativeQuery("SELECT supplier_id FROM cmart_suppliers WHERE LOWER(supplier_name) = LOWER(:s) LIMIT 1")
                    .setParameter("s", supplierName).getResultList();
            if (!rows.isEmpty() && rows.get(0) != null) {
                return ((Number) rows.get(0)).longValue();
            }
        } catch (Exception ignored) {}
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
        } catch (Exception ignored) {}
        return null;
    }

    private String resolveActor(HttpSession session) {
        if (session == null) return "admin";
        for (String name : Collections.list(session.getAttributeNames())) {
            Object v = session.getAttribute(name);
            if (v != null && !v.toString().isBlank()) return v.toString();
        }
        return "admin";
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