package com.coe.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "product")
public class Product {

    @Id
    @Column(name = "qr_code", nullable = false, length = 255, unique = true)
    private String qrCode;

    @Column(name = "product_id", nullable = false)
    private Long productId;

    @Column(name = "batch_id", nullable = false, length = 50)
    private String batchId;

    @Column(name = "product_name", nullable = false)
    private String productName;

    @Column(name = "nop")
    private Integer nop = 1;

    @Column(name = "purchase_amount", precision = 38, scale = 2)
    private BigDecimal purchaseAmount = BigDecimal.ZERO;

    @Column(name = "profit_percent", precision = 38, scale = 2)
    private BigDecimal profitPercent = BigDecimal.ZERO;

    @Column(name = "mrp", precision = 38, scale = 2)
    private BigDecimal mrp = BigDecimal.ZERO;

    @Column(name = "discount_percent", precision = 38, scale = 2)
    private BigDecimal discountPercent = BigDecimal.ZERO;

    @Column(name = "sale_amount", precision = 38, scale = 2)
    private BigDecimal saleAmount = BigDecimal.ZERO;

    @Column(name = "discount_percent_on_batch", precision = 38, scale = 2)
    private BigDecimal discountPercentOnBatch = BigDecimal.ZERO;

    @Column(name = "batch_amount", precision = 38, scale = 2)
    private BigDecimal batchAmount = BigDecimal.ZERO;

    @Column(name = "category_id", nullable = false)
    private Long categoryId;

    @Column(name = "brand_id", nullable = false)
    private Long brandId;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Lob
    @Column(name = "qr_image", nullable = false, columnDefinition = "LONGBLOB")
    private byte[] qrImage;

    @Column(name = "created_by", nullable = false)
    private Long createdBy = 1L;

    @Column(name = "created_datetime")
    private LocalDateTime createdDatetime;

    @Column(name = "update_by")
    private String updateBy;

    @Column(name = "updated_datetime")
    private LocalDateTime updatedDatetime;

    @Column(name = "is_active", nullable = false)
    private Integer isActive = 1;

    @Column(name = "is_deleted", nullable = false)
    private Integer isDeleted = 0;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (createdDatetime == null) createdDatetime = now;
        if (updatedDatetime == null) updatedDatetime = now;
        if (isActive == null) isActive = 1;
        if (isDeleted == null) isDeleted = 0;
        if (nop == null || nop <= 0) nop = 1;
        if (createdBy == null) createdBy = 1L;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedDatetime = LocalDateTime.now();
    }

    public String getQrCode() { return qrCode; }
    public void setQrCode(String qrCode) { this.qrCode = qrCode; }

    public Long getProductId() { return productId; }
    public void setProductId(Long productId) { this.productId = productId; }

    public String getBatchId() { return batchId; }
    public void setBatchId(String batchId) { this.batchId = batchId; }

    public String getProductName() { return productName; }
    public void setProductName(String productName) { this.productName = productName; }

    public Integer getNop() { return nop; }
    public void setNop(Integer nop) { this.nop = nop; }

    public BigDecimal getPurchaseAmount() { return purchaseAmount; }
    public void setPurchaseAmount(BigDecimal purchaseAmount) { this.purchaseAmount = purchaseAmount; }

    public BigDecimal getProfitPercent() { return profitPercent; }
    public void setProfitPercent(BigDecimal profitPercent) { this.profitPercent = profitPercent; }

    public BigDecimal getMrp() { return mrp; }
    public void setMrp(BigDecimal mrp) { this.mrp = mrp; }

    public BigDecimal getDiscountPercent() { return discountPercent; }
    public void setDiscountPercent(BigDecimal discountPercent) { this.discountPercent = discountPercent; }

    public BigDecimal getSaleAmount() { return saleAmount; }
    public void setSaleAmount(BigDecimal saleAmount) { this.saleAmount = saleAmount; }

    public BigDecimal getDiscountPercentOnBatch() { return discountPercentOnBatch; }
    public void setDiscountPercentOnBatch(BigDecimal discountPercentOnBatch) { this.discountPercentOnBatch = discountPercentOnBatch; }

    public BigDecimal getBatchAmount() { return batchAmount; }
    public void setBatchAmount(BigDecimal batchAmount) { this.batchAmount = batchAmount; }

    public Long getCategoryId() { return categoryId; }
    public void setCategoryId(Long categoryId) { this.categoryId = categoryId; }

    public Long getBrandId() { return brandId; }
    public void setBrandId(Long brandId) { this.brandId = brandId; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public byte[] getQrImage() { return qrImage; }
    public void setQrImage(byte[] qrImage) { this.qrImage = qrImage; }

    public Long getCreatedBy() { return createdBy; }
    public void setCreatedBy(Long createdBy) { this.createdBy = createdBy; }

    public LocalDateTime getCreatedDatetime() { return createdDatetime; }
    public void setCreatedDatetime(LocalDateTime createdDatetime) { this.createdDatetime = createdDatetime; }

    public String getUpdateBy() { return updateBy; }
    public void setUpdateBy(String updateBy) { this.updateBy = updateBy; }

    public LocalDateTime getUpdatedDatetime() { return updatedDatetime; }
    public void setUpdatedDatetime(LocalDateTime updatedDatetime) { this.updatedDatetime = updatedDatetime; }

    public Integer getIsActive() { return isActive; }
    public void setIsActive(Integer isActive) { this.isActive = isActive; }

    public Integer getIsDeleted() { return isDeleted; }
    public void setIsDeleted(Integer isDeleted) { this.isDeleted = isDeleted; }
}