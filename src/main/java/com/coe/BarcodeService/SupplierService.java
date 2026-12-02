package com.coe.BarcodeService;

import com.coe.Entity.Supplier;
import com.coe.ProductRepository.SupplierRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
public class SupplierService {

    private final SupplierRepository supplierRepository;

    public SupplierService(SupplierRepository supplierRepository) {
        this.supplierRepository = supplierRepository;
    }

    @Transactional
    public Supplier createSupplier(Supplier supplier) {
        String cleanName = supplier.getSupplierName() != null ? supplier.getSupplierName().trim() : "";
        supplier.setSupplierName(cleanName);

        // Agar supplier_name pehle se maujood hai toh dubara save na karein
        if (!cleanName.isEmpty()) {
            Optional<Supplier> existing = supplierRepository.findFirstBySupplierNameIgnoreCaseAndDeleted(cleanName, 0);
            if (existing.isPresent()) {
                return existing.get();
            }
        }

        if (supplier.getSupplierCode() == null || supplier.getSupplierCode().isBlank()) {
            supplier.setSupplierCode(generateNextSupplierCode());
        } else {
            supplier.setSupplierCode(supplier.getSupplierCode().trim().toUpperCase());
        }

        if (supplier.getActive() == null) {
            supplier.setActive(1);
        }
        if (supplier.getDeleted() == null) {
            supplier.setDeleted(0);
        }

        return supplierRepository.save(supplier);
    }

    private synchronized String generateNextSupplierCode() {
        List<String> codes = supplierRepository.findAllSupplierCodes();
        long maxNum = 0;

        for (String code : codes) {
            if (code == null) continue;
            String trimmed = code.trim().toUpperCase();
            if (trimmed.startsWith("SUP-")) {
                String suffix = trimmed.substring(4).trim();
                try {
                    long num = Long.parseLong(suffix);
                    if (num > maxNum) {
                        maxNum = num;
                    }
                } catch (NumberFormatException ignored) {
                }
            }
        }

        return String.format("SUP-%03d", maxNum + 1);
    }

    public List<Supplier> getAllActiveSuppliers() {
        return supplierRepository.findByDeletedOrderBySupplierIdDesc(0);
    }
}