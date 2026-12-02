package com.coe.BarcodeController;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
@RequestMapping("/api/products")
@CrossOrigin(origins = "*")
public class ProductRestController {

    private final ProductItemRepository productRepo;

    public ProductRestController(ProductItemRepository productRepo) {
        this.productRepo = productRepo;
    }

    @GetMapping
    public List<ProductItem> getAll() {
        return productRepo.findAll();
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody Map<String, Object> body) {
        String name = body.get("productName") != null ? body.get("productName").toString().trim() : "";
        if (name.isEmpty()) {
            return ResponseEntity.badRequest().body("Product name is required");
        }

        double rawQty = toDouble(body.get("numberOfProduct"), toDouble(body.get("stockQty"), 1.0));
        int qtyCount = Math.max(1, (int) Math.round(rawQty));

        double purchaseAmt = toDouble(body.get("purchaseAmount"), 0.0);
        double profitPct = toDouble(body.get("profitPercentage"), 0.0);
        double mrp = toDouble(body.get("mrp"), purchaseAmt + (purchaseAmt * profitPct) / 100.0);
        double discountPct = toDouble(body.get("discountPercentage"), 0.0);
        double saleAmt = toDouble(body.get("saleAmount"), toDouble(body.get("salePrice"), Math.max(0.0, mrp - (mrp * discountPct) / 100.0)));

        String supplierName = toStringOrNull(body.get("supplierName"));
        String invoiceNo = toStringOrNull(body.get("invoiceNo"));
        String purchaseDateTime = toStringOrNull(body.get("purchaseDateTime"));
        String manufacturingDateTime = toStringOrNull(body.get("manufacturingDateTime"));
        String expiryDateTime = toStringOrNull(body.get("expiryDateTime"));

        String stamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"));
        long baseSeq = productRepo.count();

        List<ProductItem> createdList = new ArrayList<>();
        for (int i = 1; i <= qtyCount; i++) {
            long seq = baseSeq + i;
            String uniqueQr = String.format("%s%03d%02d", stamp, seq, i);

            ProductItem item = new ProductItem();
            item.setProductName(name);
            item.setCategoryName(toStringOrNull(body.get("categoryName")));
            item.setCategoryCode(toStringOrNull(body.get("categoryCode")));
            item.setBrandName(toStringOrNull(body.get("brandName")));
            item.setBrandCode(toStringOrNull(body.get("brandCode")));
            item.setSupplierName(supplierName);
            item.setInvoiceNo(invoiceNo);
            item.setPurchaseDateTime(purchaseDateTime);
            item.setManufacturingDateTime(manufacturingDateTime);
            item.setExpiryDateTime(expiryDateTime);
            item.setStockQty(1.0);
            item.setNumberOfProduct((double) qtyCount);
            item.setPurchaseAmount(purchaseAmt);
            item.setProfitPercentage(profitPct);
            item.setMrp(mrp);
            item.setDiscountPercentage(discountPct);
            item.setSaleAmount(saleAmt);
            item.setSalePrice(saleAmt);
            item.setQrCode(uniqueQr);
            item.setQrImage(uniqueQr.getBytes(StandardCharsets.UTF_8));
            item.setProductCode("PRD-" + String.format("%03d", seq));

            createdList.add(productRepo.save(item));
        }

        return ResponseEntity.ok(createdList);
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Optional<ProductItem> opt = productRepo.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.status(404).body("Product not found: " + id);
        }
        ProductItem existing = opt.get();
        if (body.get("productName") != null && !body.get("productName").toString().trim().isEmpty()) {
            existing.setProductName(body.get("productName").toString().trim());
        }
        if (body.get("mrp") != null) {
            double currentMrp = existing.getMrp() != null ? existing.getMrp().doubleValue() : 0.0;
            existing.setMrp(toDouble(body.get("mrp"), currentMrp));
        }
        if (body.get("salePrice") != null || body.get("saleAmount") != null) {
            double currentSale = existing.getSalePrice() != null ? existing.getSalePrice().doubleValue() : 0.0;
            double s = toDouble(body.get("salePrice"), toDouble(body.get("saleAmount"), currentSale));
            existing.setSalePrice(s);
            existing.setSaleAmount(s);
        }
        if (body.get("stockQty") != null) {
            double q = toDouble(body.get("stockQty"), existing.getStockQty() != null ? existing.getStockQty() : 1.0);
            existing.setStockQty(q);
            existing.setNumberOfProduct(q);
        }
        existing.setUpdatedDatetime(LocalDateTime.now());
        return ResponseEntity.ok(productRepo.save(existing));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        if (!productRepo.existsById(id)) {
            return ResponseEntity.status(404).body("Product not found: " + id);
        }
        productRepo.deleteById(id);
        return ResponseEntity.ok("Deleted");
    }

    private double toDouble(Object val, double fallback) {
        if (val == null) return fallback;
        try {
            String s = val.toString().trim();
            if (s.isEmpty()) return fallback;
            return Double.parseDouble(s);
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