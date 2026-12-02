package com.coe.BarcodeController;

import com.coe.Entity.Product;
import com.coe.ProductRepository.ProductRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/products")
@CrossOrigin(origins = "*")
public class ProductSearchController {

    private final ProductRepository productRepository;

    public ProductSearchController(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    @GetMapping("/search")
    public ResponseEntity<?> searchProduct(
            @RequestParam(name = "type", required = false, defaultValue = "id") String type,
            @RequestParam(name = "query", required = false, defaultValue = "") String query) {

        String cleanQuery = query == null ? "" : query.trim();
        if (cleanQuery.isEmpty()) {
            return ResponseEntity.badRequest().body("Search query is required");
        }

        List<Product> allProducts = productRepository.findAll();
        String mode = type == null ? "id" : type.trim().toLowerCase();

        if ("id".equals(mode) || "productid".equals(mode)) {
            try {
                Long targetId = Long.parseLong(cleanQuery);
                Optional<Product> match = allProducts.stream()
                        .filter(p -> targetId.equals(getIdSafe(p)))
                        .findFirst();
                return match.<ResponseEntity<?>>map(ResponseEntity::ok)
                        .orElseGet(() -> ResponseEntity.status(404).body("Product not found for ID: " + targetId));
            } catch (NumberFormatException ex) {
                return ResponseEntity.badRequest().body("Invalid Product ID: " + cleanQuery);
            }
        }

        if ("qrcode".equals(mode) || "qr".equals(mode) || "barcode".equals(mode)) {
            String lower = cleanQuery.toLowerCase();
            List<Product> matches = allProducts.stream()
                    .filter(p -> containsIgnoreCase(getQrOrCodeSafe(p), lower))
                    .toList();
            if (matches.isEmpty()) {
                return ResponseEntity.status(404).body("Product not found for QR Code: " + cleanQuery);
            }
            return ResponseEntity.ok(matches.size() == 1 ? matches.get(0) : matches);
        }

        // Default: search by Product Name
        String lowerName = cleanQuery.toLowerCase();
        List<Product> nameMatches = allProducts.stream()
                .filter(p -> containsIgnoreCase(getNameSafe(p), lowerName))
                .toList();

        if (nameMatches.isEmpty()) {
            return ResponseEntity.status(404).body("Product not found for Name: " + cleanQuery);
        }
        return ResponseEntity.ok(nameMatches.size() == 1 ? nameMatches.get(0) : nameMatches);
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
}