package com.coe.BarcodeService;

import com.coe.Entity.Product;
import com.coe.ProductRepository.ProductRepository;
import com.coe.dto.ProductSaveRequest;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.MultiFormatWriter;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

@Service
public class BarcodeService {

    private final ProductRepository productRepository;

    public BarcodeService(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    public GeneratedBarcode generateBarcode(
            String productName,
            BigDecimal mrp,
            BigDecimal saleAmount) throws Exception {

        LocalDateTime now = LocalDateTime.now();
        String dateTime = now.format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"));

        String barcodeId;
        do {
            int randomNumber = ThreadLocalRandom.current().nextInt(1, 1001);
            barcodeId = dateTime + randomNumber;
        } while (productRepository.existsByQrCode(barcodeId));

        String generatedAt = now.format(DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm:ss"));

        String safeName = escapeJson(productName != null ? productName : "Product");
        BigDecimal mrpValue = mrp != null ? mrp : BigDecimal.ZERO;
        BigDecimal salePriceValue = saleAmount != null ? saleAmount : mrpValue;

        // QR JSON payload matching mobile scanner format
        String barcodeData = String.format(
                "{\"product_id\":\"%s\",\"product_name\":\"%s\",\"mrp\":%s,\"sale_price\":%s}",
                barcodeId,
                safeName,
                mrpValue.stripTrailingZeros().toPlainString(),
                salePriceValue.stripTrailingZeros().toPlainString()
        );

        Map<EncodeHintType, Object> hints = new HashMap<>();
        hints.put(EncodeHintType.MARGIN, 2);
        hints.put(EncodeHintType.CHARACTER_SET, "UTF-8");

        BitMatrix matrix = new MultiFormatWriter().encode(
                barcodeData,
                BarcodeFormat.QR_CODE,
                200,
                200,
                hints
        );

        ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
        MatrixToImageWriter.writeToStream(matrix, "PNG", outputStream);

        return new GeneratedBarcode(outputStream.toByteArray(), barcodeId, generatedAt);
    }

    private String escapeJson(String value) {
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    public Product saveProduct(ProductSaveRequest request) {
        if (request == null || request.getQrCode() == null || request.getQrImageBase64() == null) {
            throw new IllegalArgumentException("QR code and QR image are required");
        }

        if (productRepository.existsByQrCode(request.getQrCode())) {
            throw new IllegalArgumentException("This QR code is already saved");
        }

        String rawBase64 = request.getQrImageBase64();
        String base64Clean = rawBase64.contains(",")
                ? rawBase64.substring(rawBase64.indexOf(",") + 1)
                : rawBase64;

        byte[] imageBytes = Base64.getDecoder().decode(base64Clean);

        Product product = new Product();
        product.setProductName(request.getProductName() != null ? request.getProductName() : "Unnamed Product");
        product.setNop(request.getNop() != null ? request.getNop() : 1);
        product.setPurchaseAmount(request.getPurchaseAmount());
        product.setProfitPercent(request.getProfitPercent());
        product.setMrp(request.getMrp());
        product.setDiscountPercent(request.getDiscountPercent());
        product.setSaleAmount(request.getSaleAmount());

        // Populate price_1 (MRP) & price_2 (Sale Amount) for backward compatibility
        product.setPrice1(request.getMrp() != null ? request.getMrp() : BigDecimal.ZERO);
        product.setPrice2(request.getSaleAmount() != null ? request.getSaleAmount() : BigDecimal.ZERO);

        product.setQrCode(request.getQrCode());
        product.setQrImage(imageBytes);

        product.setCreatedBy("Ajaz");
        product.setCreatedDatetime(LocalDateTime.now());
        product.setUpdateBy(null);
        product.setUpdatedDatetime(null);
        product.setIsActive(1);
        product.setIsDeleted(0);

        return productRepository.save(product);
    }

    public static class GeneratedBarcode {
        private final byte[] image;
        private final String barcodeId;
        private final String generatedAt;

        public GeneratedBarcode(byte[] image, String barcodeId, String generatedAt) {
            this.image = image;
            this.barcodeId = barcodeId;
            this.generatedAt = generatedAt;
        }

        public byte[] getImage() { return image; }
        public String getBarcodeId() { return barcodeId; }
        public String getGeneratedAt() { return generatedAt; }
    }
}