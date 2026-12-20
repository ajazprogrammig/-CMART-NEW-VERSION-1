package com.coe.service;

import com.coe.util.QrCodeGenerator;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Query;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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
public class InventoryBillingService {

    @PersistenceContext
    private EntityManager em;

    private volatile Map<String, Object> latestScannedWebItem = null;

    @SuppressWarnings({"rawtypes", "unchecked"})
    public List getProductMaster(HttpServletRequest request) {
        String username = request.getParameter("username");
        String location = request.getParameter("location");
        String supplier = request.getParameter("supplier");
        String category = request.getParameter("category");
        String brand = request.getParameter("brand");
        String product = request.getParameter("product");
        String status = request.getParameter("status");
        String dateMode = request.getParameter("dateMode");
        String startDate = request.getParameter("startDate");
        String endDate = request.getParameter("endDate");
        printLog("username: " + username);
        printLog("location: " + location);
        printLog("supplier: " + supplier);
        printLog("category: " + category);
        printLog("brand: " + brand);
        printLog("product: " + product);
        printLog("status: " + status);
        printLog("dateMode: " + dateMode);
        printLog("startDate: " + startDate);
        printLog("endDate: " + endDate);

        String sql = "SELECT product_id, product_name, IF(is_active = 1, 'ACTIVE', 'INACTIVE') AS status " +
                "FROM product_master " +
                "WHERE COALESCE(is_deleted, 0) = 0 " +
                "ORDER BY product_id DESC";
        List<Object[]> rows = em.createNativeQuery(sql).getResultList();
        List list = new ArrayList();
        for (Object[] r : rows) {
            Map m = new LinkedHashMap();
            m.put("productId", r[0]);
            m.put("productName", r[1]);
            m.put("status", r[2]);
            list.add(m);
        }
        return list;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @Transactional
    public ServiceResponse createProductsBatch(Map body, Integer actor) {
        printLog("8888888888888888");
        printLog(actor + "");
        String name = toStr(body.get("productName"));
        if (name == null) {
            return new ServiceResponse(400, "Product Name is required.");
        }

        int safeActor = (actor != null && actor > 0) ? actor : 1;
        int qty = Math.max(1, (int) Math.round(toDouble(body.get("numberOfProduct"), toDouble(body.get("stockQty"), 1.0))));
        BigDecimal purchaseAmt = bd(toDouble(body.get("purchaseAmount"), 0.0));
        BigDecimal profitPct = bd(toDouble(body.get("profitPercentage"), 0.0));
        BigDecimal mrp = bd(toDouble(body.get("mrp"),
                purchaseAmt.add(purchaseAmt.multiply(profitPct).divide(bd(100.0), 2, RoundingMode.HALF_UP)).doubleValue()));
        BigDecimal discountPct = bd(toDouble(body.get("discountPercentage"), toDouble(body.get("discountPercent"), 0.0)));
        BigDecimal saleAmt = bd(toDouble(body.get("saleAmount"), toDouble(body.get("salePrice"),
                mrp.subtract(mrp.multiply(discountPct).divide(bd(100.0), 2, RoundingMode.HALF_UP)).max(BigDecimal.ZERO).doubleValue())));

        BigDecimal discountBatchPct = bd(toDouble(
                body.get("discountPercentOnBatch"),
                toDouble(body.get("discount_percent_on_batch"), 0.0)
        ));
        BigDecimal batchAmt = (body.get("batchAmount") != null || body.get("batch_amount") != null)
                ? bd(toDouble(body.get("batchAmount"), toDouble(body.get("batch_amount"), 0.0)))
                : mrp.subtract(mrp.multiply(discountBatchPct).divide(bd(100.0), 2, RoundingMode.HALF_UP))
                .max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        // Server-side validation matching frontend rules
        List<String> errors = new ArrayList<>();
        if (discountPct.compareTo(BigDecimal.ZERO) < 0 || discountPct.compareTo(bd(100.0)) > 0
                || discountBatchPct.compareTo(BigDecimal.ZERO) < 0 || discountBatchPct.compareTo(bd(100.0)) > 0) {
            errors.add("* Discount(%) 0% se 100% ke beech hona chahiye.");
        }
        if (purchaseAmt.compareTo(BigDecimal.ZERO) <= 0 || mrp.compareTo(BigDecimal.ZERO) <= 0) {
            errors.add("* Purchase Amount aur MRP 0 se zyada hone chahiye.");
        }
        if (!(purchaseAmt.compareTo(mrp) < 0
                && purchaseAmt.compareTo(saleAmt) < 0
                && purchaseAmt.compareTo(batchAmt) < 0)) {
            errors.add("* Purchase Amount hamesha MRP, Sale Amount aur Batch Amount se kam hona chahiye.");
        }
        if (!(mrp.compareTo(purchaseAmt) > 0
                && mrp.compareTo(saleAmt) > 0
                && mrp.compareTo(batchAmt) > 0)) {
            errors.add("* MRP hamesha Purchase Amount, Sale Amount aur Batch Amount se zyada hona chahiye.");
        }
        if (!(saleAmt.compareTo(purchaseAmt) > 0
                && saleAmt.compareTo(batchAmt) > 0
                && saleAmt.compareTo(mrp) < 0)) {
            errors.add("* Sale Amount Purchase Amount aur Batch Amount se zyada, aur MRP se kam hona chahiye.");
        }
        if (!(batchAmt.compareTo(purchaseAmt) > 0
                && batchAmt.compareTo(mrp) < 0
                && batchAmt.compareTo(saleAmt) < 0)) {
            errors.add("* Batch Amount Purchase Amount se zyada, aur MRP aur Sale Amount se kam hona chahiye.");
        }

        if (!errors.isEmpty()) {
            double overallMaxBatchDisc = 0.0;
            if (mrp.compareTo(BigDecimal.ZERO) > 0 && purchaseAmt.compareTo(BigDecimal.ZERO) > 0 && mrp.compareTo(purchaseAmt) > 0) {
                double ratio = purchaseAmt.divide(mrp, 6, RoundingMode.HALF_UP).doubleValue();
                overallMaxBatchDisc = Math.max(0.0, Math.floor(((1.0 - ratio) * 100.0) * 100.0 - 1.0) / 100.0);
            }
            double alwaysLessThanBatchMaxMrp = Math.max(0.0, Math.round((overallMaxBatchDisc - 0.01) * 100.0) / 100.0);

            String validationMessage =
                    String.join("\n", errors) +
                            "\n\nAapka Discount Input:\n" +
                            "* Discount(%) On MRP: " + String.format("%.2f", discountPct.doubleValue()) + "%\n" +
                            "* Discount(%) On Batch: " + String.format("%.2f", discountBatchPct.doubleValue()) + "%\n\n" +
                            "Max Kitna Discount(%) Daal Sakte Hain:\n" +
                            "* Max Discount(%) On MRP: " + String.format("%.2f", alwaysLessThanBatchMaxMrp) +
                            "% tak (hamesha " + String.format("%.2f", overallMaxBatchDisc) + "% se kam aur Discount(%) On Batch se kam)\n" +
                            "* Max Discount(%) On Batch: " + String.format("%.2f", overallMaxBatchDisc) +
                            "% tak (aur Discount(%) On MRP se zyada)\n\n" +
                            "Abhi Ki Values:\n" +
                            "Purchase: ₹" + String.format("%.2f", purchaseAmt.doubleValue()) +
                            " | MRP: ₹" + String.format("%.2f", mrp.doubleValue()) +
                            " | Sale: ₹" + String.format("%.2f", saleAmt.doubleValue()) +
                            " | Batch: ₹" + String.format("%.2f", batchAmt.doubleValue());

            return new ServiceResponse(400, validationMessage);
        }

        String categoryName = toStr(body.get("categoryName"));
        String categoryCode = toStr(body.get("categoryCode"));
        String brandName = toStr(body.get("brandName"));
        String brandCode = toStr(body.get("brandCode"));
        String supplierName = toStr(body.get("supplierName"));
        String invoiceNo = toStr(body.get("invoiceNo"));
        Date purchaseDate = parseDate(body.get("purchaseDateTime"));
        Date mfgDate = parseDate(body.get("manufacturingDateTime"));
        Date expDate = parseDate(body.get("expiryDateTime"));
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());
        String stamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"));

        Long supplierId = findSupplierId(supplierName);
        long categoryId = resolveCategoryId(categoryName, categoryCode, safeActor);
        long brandId = resolveBrandId(brandName, brandCode, safeActor);

        List<Object[]> existingMaster = em.createNativeQuery(
                        "SELECT product_id FROM product_master WHERE product_name = :pName AND COALESCE(is_deleted, 0) = 0 LIMIT 1")
                .setParameter("pName", name).getResultList();
        if (existingMaster.isEmpty()) {
            em.createNativeQuery(
                            "INSERT INTO product_master (product_name, is_active, is_deleted, created_by, created_at) " +
                                    "VALUES (:pName, 1, 0, :actor, :nowTs)")
                    .setParameter("pName", name)
                    .setParameter("actor", safeActor)
                    .setParameter("nowTs", now)
                    .executeUpdate();
        } else {
            em.createNativeQuery(
                            "UPDATE product_master SET is_active = 1, updated_by = :actor, updated_at = :nowTs " +
                                    "WHERE product_name = :pName AND COALESCE(is_deleted, 0) = 0")
                    .setParameter("pName", name)
                    .setParameter("actor", safeActor)
                    .setParameter("nowTs", now)
                    .executeUpdate();
        }

        long productId = ((Number) em.createNativeQuery(
                        "SELECT product_id FROM product_master WHERE product_name = :pName AND COALESCE(is_deleted, 0) = 0 LIMIT 1")
                .setParameter("pName", name).getSingleResult()).longValue();
        BigDecimal qtyDec = BigDecimal.valueOf(qty).setScale(3, RoundingMode.HALF_UP);

        List<Object[]> recentBatchRows = em.createNativeQuery(
                        "SELECT b.batch_id, b.product_id FROM product_batch b " +
                                "WHERE b.product_id = :pid AND COALESCE(b.supplier_name, '') = COALESCE(:supName, '') " +
                                "AND COALESCE(b.invoice_no, '') = COALESCE(:invNo, '') AND b.purchase_price = :purchPrice " +
                                "AND b.selling_price = :sellPrice AND b.quantity_received = :qtyRec " +
                                "AND COALESCE(b.is_deleted, 0) = 0 " +
                                "AND b.created_at >= (NOW() - INTERVAL 10 SECOND) ORDER BY b.created_at DESC LIMIT 1")
                .setParameter("pid", productId).setParameter("supName", supplierName).setParameter("invNo", invoiceNo)
                .setParameter("purchPrice", purchaseAmt).setParameter("sellPrice", saleAmt).setParameter("qtyRec", qtyDec)
                .getResultList();

        if (!recentBatchRows.isEmpty()) {
            String existingBatchId = String.valueOf(recentBatchRows.get(0)[0]);
            List<Object[]> existingProds = em.createNativeQuery(
                            "SELECT product_id, batch_id, qr_code, product_name, mrp, sale_amount, discount_percent_on_batch, batch_amount, qr_image " +
                                    "FROM product WHERE batch_id = :bid AND COALESCE(is_deleted, 0) = 0 ORDER BY qr_code ASC")
                    .setParameter("bid", existingBatchId).getResultList();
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
                row.put("discountPercentOnBatch", pr[6]);
                row.put("batchAmount", pr[7]);
                row.put("qrImageBase64", toDataUriBase64(pr[8]));
                row.put("quantity", qty);
                reused.add(row);
            }
            return new ServiceResponse(200, reused);
        }

        String batchId = "BATCH-" + stamp + "-" + productId;
        Query insBatch = em.createNativeQuery(
                "INSERT INTO product_batch (batch_id, product_id, supplier_id, supplier_name, purchase_date, manufacturing_date, expiry_date, " +
                        "purchase_price, mrp, selling_price, quantity_received, quantity_available, quantity_damaged, invoice_no, batch_status, " +
                        "is_active, is_deleted, created_by, created_at, updated_at) " +
                        "VALUES (:bid, :pid, :supId, :supName, :pDate, :mDate, :eDate, :purchPrice, :mrp, :sellPrice, :qtyRec, :qtyAvail, 0.000, :invNo, 'ACTIVE', " +
                        "1, 0, :actor, :nowTs, :nowTs)");
        insBatch.setParameter("bid", batchId).setParameter("pid", productId).setParameter("supId", supplierId)
                .setParameter("supName", supplierName).setParameter("pDate", purchaseDate).setParameter("mDate", mfgDate)
                .setParameter("eDate", expDate).setParameter("purchPrice", purchaseAmt).setParameter("mrp", mrp)
                .setParameter("sellPrice", saleAmt).setParameter("qtyRec", qtyDec).setParameter("qtyAvail", qtyDec)
                .setParameter("invNo", invoiceNo).setParameter("actor", safeActor).setParameter("nowTs", now).executeUpdate();

        String customQr = toStr(body.get("qrCode"));
        List created = new ArrayList();
        for (int i = 1; i <= qty; i++) {
            String uniqueQr = (qty == 1 && customQr != null)
                    ? customQr
                    : String.format("%s%03d%03d", stamp, (int) (Math.random() * 900) + 100, i);
            byte[] qrBytes = QrCodeGenerator.generateProductQrPng(
                    uniqueQr, name, batchId, mrp.stripTrailingZeros().toPlainString(),
                    saleAmt.stripTrailingZeros().toPlainString(), 300);

            Query insProd = em.createNativeQuery(
                    "INSERT INTO product (product_id, batch_id, created_by, created_datetime, created_at, updated_by, updated_at, is_active, is_deleted, " +
                            "price_1, price_2, product_name, qr_code, qr_image, discount_percent, mrp, nop, profit_percent, purchase_amount, sale_amount, " +
                            "discount_percent_on_batch, batch_amount, category_id, brand_id) " +
                            "VALUES (:pid, :bid, :createdBy, :createdDt, :createdDt, :createdBy, :createdDt, 1, 0, " +
                            ":price1, :price2, :pName, :qrCode, :qrImg, :discPct, :mrp, :nop, :profPct, :purchAmt, :saleAmt, " +
                            ":discBatchPct, :batchAmt, :catId, :brandId)");
            insProd.setParameter("pid", productId).setParameter("bid", batchId).setParameter("createdBy", safeActor)
                    .setParameter("createdDt", now).setParameter("price1", purchaseAmt).setParameter("price2", saleAmt)
                    .setParameter("pName", name).setParameter("qrCode", uniqueQr).setParameter("qrImg", qrBytes)
                    .setParameter("discPct", discountPct).setParameter("mrp", mrp).setParameter("nop", 1)
                    .setParameter("profPct", profitPct).setParameter("purchAmt", purchaseAmt).setParameter("saleAmt", saleAmt)
                    .setParameter("discBatchPct", discountBatchPct).setParameter("batchAmt", batchAmt)
                    .setParameter("catId", categoryId).setParameter("brandId", brandId).executeUpdate();

            Map row = new LinkedHashMap();
            row.put("productId", productId);
            row.put("batchId", batchId);
            row.put("qrCode", uniqueQr);
            row.put("productName", name);
            row.put("supplierName", supplierName);
            row.put("invoiceNo", invoiceNo);
            row.put("mrp", mrp);
            row.put("saleAmount", saleAmt);
            row.put("discountPercentOnBatch", discountBatchPct);
            row.put("batchAmount", batchAmt);
            row.put("qrImageBase64", "data:image/png;base64," + Base64.getEncoder().encodeToString(qrBytes));
            row.put("quantity", qty);
            created.add(row);
        }
        return new ServiceResponse(200, created);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public ServiceResponse scanByQr(String qrCode) {
        String code = qrCode != null ? qrCode.trim() : "";
        if (code.isEmpty()) return new ServiceResponse(400, "QR Code required");

        String sql = "SELECT p.product_id, p.qr_code, p.product_name, p.mrp, p.sale_amount, " +
                "b.batch_id, b.purchase_price, COALESCE(b.quantity_available, 0) " +
                "FROM product p LEFT JOIN product_batch b ON b.batch_id = p.batch_id " +
                "WHERE TRIM(p.qr_code) = :qr AND COALESCE(p.is_deleted, 0) <> 1 ORDER BY b.created_at DESC LIMIT 1";
        List<Object[]> rows = em.createNativeQuery(sql).setParameter("qr", code).getResultList();
        if (rows.isEmpty()) {
            return new ServiceResponse(404, "QR Code not found: " + code);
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
        return new ServiceResponse(200, m);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    @Transactional
    public ServiceResponse createSale(Map body, Integer actor) {
        Object rawItems = body.get("items");
        if (!(rawItems instanceof List itemList) || itemList.isEmpty()) {
            return new ServiceResponse(400, "Scan at least one product before billing.");
        }
        em.createNativeQuery("INSERT IGNORE INTO bill_counter (id, last_bill_number) VALUES (1, 0)").executeUpdate();
        em.createNativeQuery("UPDATE bill_counter SET last_bill_number = last_bill_number + 1 WHERE id = 1").executeUpdate();
        long billNumber = ((Number) em.createNativeQuery("SELECT last_bill_number FROM bill_counter WHERE id = 1").getSingleResult()).longValue();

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
            BigDecimal defaultMrp = BigDecimal.ZERO;
            BigDecimal defaultSale = BigDecimal.ZERO;

            if (qr != null) {
                List<Object[]> pRows = em.createNativeQuery(
                                "SELECT product_id, product_name, mrp, sale_amount FROM product WHERE TRIM(qr_code) = :qr AND COALESCE(is_deleted, 0) = 0 LIMIT 1")
                        .setParameter("qr", qr).getResultList();
                if (!pRows.isEmpty()) {
                    pid = ((Number) pRows.get(0)[0]).longValue();
                    pName = String.valueOf(pRows.get(0)[1]);
                    defaultMrp = bd(toDouble(pRows.get(0)[2], 0.0));
                    defaultSale = bd(toDouble(pRows.get(0)[3], 0.0));
                }
            }
            List<Object[]> mRows = em.createNativeQuery(
                            "SELECT product_name FROM product_master WHERE product_id = :pid AND COALESCE(is_deleted, 0) = 0")
                    .setParameter("pid", pid).getResultList();
            if (mRows.isEmpty()) {
                return new ServiceResponse(400, "Product not found in product_master: " + pid);
            }
            if (pName == null) pName = String.valueOf(mRows.get(0)[0]);

            BigDecimal mrp = bd(toDouble(item.get("mrp"), defaultMrp.doubleValue()));
            BigDecimal salePrice = bd(toDouble(item.get("salePrice"), defaultSale.doubleValue()));
            BigDecimal purchPrice = BigDecimal.ZERO;

            List<Object[]> bRows = em.createNativeQuery(
                            "SELECT batch_id, purchase_price, quantity_available FROM product_batch " +
                                    "WHERE product_id = :pid AND quantity_available > 0 AND COALESCE(is_deleted, 0) = 0 " +
                                    "ORDER BY created_at ASC LIMIT 1")
                    .setParameter("pid", pid).getResultList();
            if (!bRows.isEmpty()) {
                String bid = String.valueOf(bRows.get(0)[0]);
                purchPrice = bd(toDouble(bRows.get(0)[1], 0.0));
                double avail = toDouble(bRows.get(0)[2], 0.0);
                double nextAvail = Math.max(0.0, avail - qty);
                String nextStatus = nextAvail <= 0 ? "EMPTY" : "ACTIVE";
                em.createNativeQuery("UPDATE product_batch SET quantity_available = :avail, batch_status = :st, updated_at = NOW() WHERE batch_id = :bid")
                        .setParameter("avail", nextAvail).setParameter("st", nextStatus).setParameter("bid", bid).executeUpdate();
            }
            if (qr != null && !qr.isBlank()) {
                em.createNativeQuery("UPDATE scaned_qrcod SET status = 1 WHERE TRIM(q_rcode) = :qr AND status = 0")
                        .setParameter("qr", qr.trim()).executeUpdate();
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
                .setParameter("bn", billNumber).setParameter("bdt", billTs).setParameter("tot", totalAmount).executeUpdate();

        for (Object itemObj : processedItems) {
            if (!(itemObj instanceof Map pi)) continue;
            Query insDet = em.createNativeQuery(
                    "INSERT INTO sale_details (bill_number, product_id, product_name, mrp, sale_price, purchase_price, quantity, line_total, profit_loss) " +
                            "VALUES (:bn, :pid, :pname, :mrp, :sprice, :pprice, :qty, :ltot, :pl)");
            insDet.setParameter("bn", billNumber).setParameter("pid", pi.get("productId")).setParameter("pname", pi.get("productName"))
                    .setParameter("mrp", pi.get("mrp")).setParameter("sprice", pi.get("salePrice")).setParameter("pprice", pi.get("purchasePrice"))
                    .setParameter("qty", pi.get("quantity")).setParameter("ltot", pi.get("lineTotal")).setParameter("pl", pi.get("profitLoss"))
                    .executeUpdate();
        }

        Map resp = new LinkedHashMap();
        resp.put("billNumber", billNumber);
        resp.put("billDate", billTs.toLocalDateTime().toString());
        resp.put("cashier", actor);
        resp.put("totalAmount", totalAmount);
        resp.put("totalSaved", totalSaved);
        resp.put("totalQty", totalQty);
        resp.put("itemCount", processedItems.size());
        resp.put("items", processedItems);
        return new ServiceResponse(200, resp);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public List getSaleDetails() {
        String sql = "SELECT sd.id, sd.bill_number, s.bill_date, sd.product_id, sd.product_name, " +
                "sd.mrp, sd.sale_price, sd.quantity, sd.line_total, s.total_amount " +
                "FROM sale_details sd JOIN sale s ON s.bill_number = sd.bill_number ORDER BY sd.id DESC";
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
    public List getProfitLoss() {
        String sql = "SELECT sd.bill_number, s.bill_date, sd.product_id, sd.product_name, sd.quantity, " +
                "sd.purchase_price, sd.sale_price, sd.line_total, " +
                "(sd.purchase_price * sd.quantity) AS total_cost, sd.profit_loss " +
                "FROM sale_details sd JOIN sale s ON s.bill_number = sd.bill_number ORDER BY sd.id DESC";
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
    public List getStockSummary() {
        String sql = "SELECT pm.product_id, pm.product_name, " +
                "COALESCE(MAX(p.mrp), 0) AS mrp, COALESCE(MAX(p.sale_amount), 0) AS sale_price, " +
                "COALESCE(SUM(b.quantity_received), 0) AS received_qty, " +
                "COALESCE(SUM(b.quantity_available), 0) AS available_qty, " +
                "COALESCE(SUM(b.quantity_damaged), 0) AS damaged_qty, " +
                "COALESCE(SUM(b.quantity_available * b.purchase_price), 0) AS stock_value " +
                "FROM product_master pm " +
                "LEFT JOIN product p ON p.product_id = pm.product_id AND COALESCE(p.is_deleted, 0) = 0 " +
                "LEFT JOIN product_batch b ON b.product_id = pm.product_id AND COALESCE(b.is_deleted, 0) = 0 " +
                "WHERE COALESCE(pm.is_deleted, 0) = 0 " +
                "GROUP BY pm.product_id, pm.product_name ORDER BY pm.product_id DESC";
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
    public List getBatches() {
        String sql = "SELECT b.batch_id, b.product_id, pm.product_name, b.supplier_name, b.invoice_no, " +
                "b.purchase_date, b.manufacturing_date, b.expiry_date, b.purchase_price, b.selling_price, " +
                "b.quantity_received, b.quantity_available, b.batch_status " +
                "FROM product_batch b LEFT JOIN product_master pm ON pm.product_id = b.product_id " +
                "WHERE COALESCE(b.is_deleted, 0) = 0 ORDER BY b.created_at DESC";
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

    @SuppressWarnings({"rawtypes", "unchecked"})
    @Transactional
    public ServiceResponse pushScannedToWeb(Map body, long userId) {
        String qrCode = toStr(body.get("qrCode"));
        if (qrCode == null) qrCode = toStr(body.get("productId"));
        if (qrCode == null) qrCode = toStr(body.get("q_rcode"));
        if (qrCode == null) {
            return new ServiceResponse(400, Map.of("message", "qrCode is required"));
        }

        List<Object[]> existingRows = em.createNativeQuery(
                        "SELECT id FROM scaned_qrcod WHERE TRIM(q_rcode) = :qr AND userid = :uid LIMIT 1")
                .setParameter("qr", qrCode).setParameter("uid", userId).getResultList();
        if (!existingRows.isEmpty()) {
            Map<String, Object> dupResp = new LinkedHashMap<>();
            dupResp.put("alreadyAdded", true);
            dupResp.put("qrCode", qrCode);
            dupResp.put("userid", userId);
            dupResp.put("message", "already added");
            return new ServiceResponse(409, dupResp);
        }

        long nowMillis = System.currentTimeMillis();
        em.createNativeQuery("INSERT INTO scaned_qrcod (q_rcode, date_time, status, userid) VALUES (:qr, :dt, 0, :uid)")
                .setParameter("qr", qrCode).setParameter("dt", nowMillis).setParameter("uid", userId).executeUpdate();

        Map<String, Object> prodDetails = lookupProductForQr(qrCode, body);
        Map<String, Object> payload = new LinkedHashMap<>();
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
        String sql = "SELECT s.id, TRIM(s.q_rcode) AS qr_code, s.date_time, s.status, s.userid, " +
                "p.product_id, p.product_name, p.mrp, p.sale_amount " +
                "FROM scaned_qrcod s " +
                "LEFT JOIN product p ON TRIM(p.qr_code) = TRIM(s.q_rcode) AND COALESCE(p.is_deleted, 0) <> 1 " +
                "WHERE s.userid = :uid AND s.status = :st ORDER BY s.id ASC";
        printLog("fetchPendingScannedQrcodes for userId: " + userid);
        List<Object[]> rows = em.createNativeQuery(sql)
                .setParameter("uid", userid)
                .setParameter("st", status != null ? status : 0)
                .getResultList();
        List result = new ArrayList<>();
        for (Object[] r : rows) {
            String code = r[1] != null ? r[1].toString().trim() : "";
            if (code.isEmpty()) continue;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("scanId", r[0]);
            item.put("qrCode", code);
            item.put("dateTime", r[2]);
            item.put("status", r[3]);
            item.put("userid", r[4]);
            item.put("productId", r[5] != null ? r[5] : code);
            item.put("productName", r[6] != null ? r[6].toString() : ("QR-" + code));
            item.put("mrp", r[7] != null ? r[7] : BigDecimal.ZERO);
            item.put("salePrice", r[8] != null ? r[8] : BigDecimal.ZERO);
            item.put("quantity", 1);
            result.add(item);
        }
        return result;
    }

    @SuppressWarnings("rawtypes")
    private Map<String, Object> lookupProductForQr(String qrCode, Map body) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("productId", body != null && body.get("productId") != null ? body.get("productId") : qrCode);
        out.put("productName", body != null && toStr(body.get("productName")) != null ? toStr(body.get("productName")) : ("QR-" + qrCode));
        out.put("mrp", body != null && body.get("mrp") != null ? body.get("mrp") : BigDecimal.ZERO);
        out.put("salePrice", body != null && body.get("salePrice") != null ? body.get("salePrice") : BigDecimal.ZERO);

        List<Object[]> rows = em.createNativeQuery(
                        "SELECT p.product_id, p.product_name, p.mrp, p.sale_amount " +
                                "FROM product p WHERE TRIM(p.qr_code) = :qr AND COALESCE(p.is_deleted, 0) <> 1 LIMIT 1")
                .setParameter("qr", qrCode).getResultList();
        if (!rows.isEmpty()) {
            Object[] r = rows.get(0);
            if (r[0] != null) out.put("productId", r[0]);
            if (r[1] != null) out.put("productName", r[1].toString());
            if (r[2] != null) out.put("mrp", r[2]);
            if (r[3] != null) out.put("salePrice", r[3]);
        }
        return out;
    }

    private long resolveCategoryId(String categoryName, String categoryCode, int actorId) {
        String name = (categoryName == null || categoryName.isBlank()) ? "General" : categoryName.trim();
        List rows = em.createNativeQuery(
                        "SELECT category_id FROM categories WHERE LOWER(category_name) = LOWER(:n) AND COALESCE(is_deleted, 0) = 0 LIMIT 1")
                .setParameter("n", name).getResultList();
        if (!rows.isEmpty() && rows.get(0) != null) {
            return ((Number) rows.get(0)).longValue();
        }
        String code = (categoryCode == null || categoryCode.isBlank()) ? "CAT-GEN" : categoryCode.trim();
        em.createNativeQuery(
                        "INSERT INTO categories (category_code, category_name, is_active, is_deleted, created_by, created_at) " +
                                "VALUES (:code, :name, 1, 0, :actor, NOW())")
                .setParameter("code", code).setParameter("name", name).setParameter("actor", actorId).executeUpdate();
        return ((Number) em.createNativeQuery("SELECT LAST_INSERT_ID()").getSingleResult()).longValue();
    }

    private long resolveBrandId(String brandName, String brandCode, int actorId) {
        String name = (brandName == null || brandName.isBlank()) ? "Generic" : brandName.trim();
        List rows = em.createNativeQuery(
                        "SELECT brand_id FROM brand WHERE LOWER(brand_name) = LOWER(:n) AND COALESCE(is_deleted, 0) = 0 LIMIT 1")
                .setParameter("n", name).getResultList();
        if (!rows.isEmpty() && rows.get(0) != null) {
            return ((Number) rows.get(0)).longValue();
        }
        String code = (brandCode == null || brandCode.isBlank()) ? "BRD-GEN" : brandCode.trim();
        em.createNativeQuery(
                        "INSERT INTO brand (brand_code, brand_name, is_active, is_deleted, created_by, created_at) " +
                                "VALUES (:code, :name, 1, 0, :actor, NOW())")
                .setParameter("code", code).setParameter("name", name).setParameter("actor", actorId).executeUpdate();
        return ((Number) em.createNativeQuery("SELECT LAST_INSERT_ID()").getSingleResult()).longValue();
    }

    @SuppressWarnings("rawtypes")
    private Long findSupplierId(String supplierName) {
        if (supplierName == null || supplierName.isBlank()) return null;
        try {
            List rows = em.createNativeQuery(
                            "SELECT supplier_id FROM supplier WHERE LOWER(supplier_name) = LOWER(:s) AND COALESCE(is_deleted, 0) = 0 LIMIT 1")
                    .setParameter("s", supplierName).getResultList();
            if (!rows.isEmpty() && rows.get(0) != null) {
                return ((Number) rows.get(0)).longValue();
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

    private String toDataUriBase64(Object blobObj) {
        if (blobObj == null) return null;
        byte[] bytes = null;
        if (blobObj instanceof byte[]) {
            bytes = (byte[]) blobObj;
        } else if (blobObj instanceof java.sql.Blob blob) {
            try {
                bytes = blob.getBytes(1, (int) blob.length());
            } catch (Exception ignored) {
            }
        }
        if (bytes == null || bytes.length == 0) return null;
        return "data:image/png;base64," + Base64.getEncoder().encodeToString(bytes);
    }
}
