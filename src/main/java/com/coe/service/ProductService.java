package com.coe.service;

import com.coe.entity.Product;
import com.coe.entity.ProductItem;
import com.coe.repository.ProductItemRepository;
import com.coe.repository.ProductRepository;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class ProductService {

    private final ProductItemRepository productItemRepo;
    private final ProductRepository productRepository;

    public ProductService(ProductItemRepository productItemRepo, ProductRepository productRepository) {
        this.productItemRepo = productItemRepo;
        this.productRepository = productRepository;
    }

    public List<ProductItem> getAll() {
        return productItemRepo.findAll();
    }

    public ServiceResponse create(Map<String, Object> body) {
        String name = body.get("productName") != null ? body.get("productName").toString().trim() : "";
        if (name.isEmpty()) {
            return new ServiceResponse(400, "Product name is required");
        }

        double rawQty = toDouble(body.get("numberOfProduct"), toDouble(body.get("stockQty"), 1.0));
        int qtyCount = Math.max(1, (int) Math.round(rawQty));
        double purchaseAmt = toDouble(body.get("purchaseAmount"), 0.0);
        double profitPct = toDouble(body.get("profitPercentage"), 0.0);
        double mrp = toDouble(body.get("mrp"), purchaseAmt + (purchaseAmt * profitPct) / 100.0);
        double discountPct = toDouble(body.get("discountPercentage"), 0.0);
        double saleAmt = toDouble(body.get("saleAmount"),
                toDouble(body.get("salePrice"), Math.max(0.0, mrp - (mrp * discountPct) / 100.0)));

        String stamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"));
        long baseSeq = productItemRepo.count();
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
            item.setSupplierName(toStringOrNull(body.get("supplierName")));
            item.setInvoiceNo(toStringOrNull(body.get("invoiceNo")));
            item.setPurchaseDateTime(toStringOrNull(body.get("purchaseDateTime")));
            item.setManufacturingDateTime(toStringOrNull(body.get("manufacturingDateTime")));
            item.setExpiryDateTime(toStringOrNull(body.get("expiryDateTime")));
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

            createdList.add(productItemRepo.save(item));
        }
        return new ServiceResponse(200, createdList);
    }

    public ServiceResponse update(Long id, Map<String, Object> body) {
        Optional<ProductItem> opt = productItemRepo.findById(id);
        if (opt.isEmpty()) {
            return new ServiceResponse(404, "Product not found: " + id);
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
        return new ServiceResponse(200, productItemRepo.save(existing));
    }

    public ServiceResponse delete(Long id) {
        if (!productItemRepo.existsById(id)) {
            return new ServiceResponse(404, "Product not found: " + id);
        }
        productItemRepo.deleteById(id);
        return new ServiceResponse(200, "Deleted");
    }

    public ServiceResponse search(String type, String query) {
        String cleanQuery = query == null ? "" : query.trim();
        if (cleanQuery.isEmpty()) {
            return new ServiceResponse(400, "Search query is required");
        }

        List<Product> allProducts = productRepository.findAll();
        String mode = type == null ? "id" : type.trim().toLowerCase();

        if ("id".equals(mode) || "productid".equals(mode)) {
            try {
                Long targetId = Long.parseLong(cleanQuery);
                Optional<Product> match = allProducts.stream()
                        .filter(p -> targetId.equals(getIdSafe(p)))
                        .findFirst();
                return match.<ServiceResponse>map(p -> new ServiceResponse(200, p))
                        .orElseGet(() -> new ServiceResponse(404, "Product not found for ID: " + targetId));
            } catch (NumberFormatException ex) {
                return new ServiceResponse(400, "Invalid Product ID: " + cleanQuery);
            }
        }

        if ("qrcode".equals(mode) || "qr".equals(mode) || "barcode".equals(mode)) {
            String lower = cleanQuery.toLowerCase();
            List<Product> matches = allProducts.stream()
                    .filter(p -> containsIgnoreCase(getQrOrCodeSafe(p), lower))
                    .toList();
            if (matches.isEmpty()) {
                return new ServiceResponse(404, "Product not found for QR Code: " + cleanQuery);
            }
            return new ServiceResponse(200, matches.size() == 1 ? matches.get(0) : matches);
        }

        String lowerName = cleanQuery.toLowerCase();
        List<Product> nameMatches = allProducts.stream()
                .filter(p -> containsIgnoreCase(getNameSafe(p), lowerName))
                .toList();
        if (nameMatches.isEmpty()) {
            return new ServiceResponse(404, "Product not found for Name: " + cleanQuery);
        }
        return new ServiceResponse(200, nameMatches.size() == 1 ? nameMatches.get(0) : nameMatches);
    }

    private Long getIdSafe(Product p) {
        try {
            var m = p.getClass().getMethod("getProductId");
            Object val = m.invoke(p);
            if (val instanceof Long l) return l;
            if (val instanceof Number n) return n.longValue();
        } catch (Exception ignored) {
        }
        try {
            var m = p.getClass().getMethod("getId");
            Object val = m.invoke(p);
            if (val instanceof Long l) return l;
            if (val instanceof Number n) return n.longValue();
        } catch (Exception ignored) {
        }
        return null;
    }

    private String getNameSafe(Product p) {
        try {
            var m = p.getClass().getMethod("getProductName");
            Object val = m.invoke(p);
            return val != null ? val.toString() : "";
        } catch (Exception ignored) {
            return "";
        }
    }

    private String getQrOrCodeSafe(Product p) {
        StringBuilder sb = new StringBuilder();
        for (String getter : List.of("getQrCode", "getQrcode", "getBarcodeValue", "getBarcode", "getProductCode", "getCode")) {
            try {
                var m = p.getClass().getMethod(getter);
                Object val = m.invoke(p);
                if (val != null) sb.append(" ").append(val);
            } catch (Exception ignored) {
            }
        }
        return sb.toString().trim();
    }

    private boolean containsIgnoreCase(String source, String needle) {
        return source != null && needle != null && source.toLowerCase().contains(needle);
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