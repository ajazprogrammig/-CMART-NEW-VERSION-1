package com.coe.service;

import com.coe.entity.Supplier;
import com.coe.repository.SupplierRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class SupplierService {

    private final SupplierRepository supplierRepository;

    public SupplierService(SupplierRepository supplierRepository) {
        this.supplierRepository = supplierRepository;
    }

    public List<Supplier> getAllActiveSuppliers() {
        return supplierRepository.findByDeletedOrderBySupplierIdDesc(0);
    }

    public List<Supplier> getAllSupplier() {
        return supplierRepository.findByDeletedOrderBySupplierIdDesc(0);
    }

    @Transactional
    public ServiceResponse createSupplier(Map<String, Object> body) {
        String cleanName = toStringOrNull(body.get("supplierName"));
        if (cleanName == null) {
            return new ServiceResponse(400, "Supplier Name is required.");
        }

        Optional<Supplier> existing = supplierRepository.findFirstBySupplierNameIgnoreCaseAndDeleted(cleanName, 0);
        if (existing.isPresent()) {
            return new ServiceResponse(200, existing.get());
        }

        Supplier supplier = new Supplier();
        supplier.setSupplierName(cleanName);

        String code = toStringOrNull(body.get("supplierCode"));
        supplier.setSupplierCode(code != null ? code.toUpperCase() : generateNextSupplierCode());

        supplier.setContactPerson(toStringOrNull(body.get("contactPerson")));
        supplier.setMobile(toStringOrNull(body.get("mobile")));
        supplier.setEmail(toStringOrNull(body.get("email")));
        supplier.setAddress(toStringOrNull(body.get("address")));
        supplier.setCity(toStringOrNull(body.get("city")));
        supplier.setState(toStringOrNull(body.get("state")));
        supplier.setPincode(toStringOrNull(body.get("pincode")));
        supplier.setGstin(toStringOrNull(body.get("gstin")));
        supplier.setActive(1);
        supplier.setDeleted(0);

        return new ServiceResponse(200, supplierRepository.save(supplier));
    }

    @Transactional
    public ServiceResponse updateSupplier(Long id, Map<String, Object> body) {
        if (id == null) {
            return new ServiceResponse(400, "Invalid supplier ID");
        }
        return supplierRepository.findById(id)
                .<ServiceResponse>map(existing -> {
                    if (body.containsKey("supplierName")) {
                        String name = toStringOrNull(body.get("supplierName"));
                        if (name != null) {
                            existing.setSupplierName(name);
                        }
                    }
                    if (body.containsKey("supplierCode")) {
                        String code = toStringOrNull(body.get("supplierCode"));
                        if (code != null) {
                            existing.setSupplierCode(code.toUpperCase());
                        }
                    }
                    if (body.containsKey("contactPerson")) {
                        existing.setContactPerson(toStringOrNull(body.get("contactPerson")));
                    }
                    if (body.containsKey("mobile")) {
                        existing.setMobile(toStringOrNull(body.get("mobile")));
                    }
                    if (body.containsKey("email")) {
                        existing.setEmail(toStringOrNull(body.get("email")));
                    }
                    if (body.containsKey("address")) {
                        existing.setAddress(toStringOrNull(body.get("address")));
                    }
                    if (body.containsKey("city")) {
                        existing.setCity(toStringOrNull(body.get("city")));
                    }
                    if (body.containsKey("state")) {
                        existing.setState(toStringOrNull(body.get("state")));
                    }
                    if (body.containsKey("pincode")) {
                        existing.setPincode(toStringOrNull(body.get("pincode")));
                    }
                    if (body.containsKey("gstin")) {
                        existing.setGstin(toStringOrNull(body.get("gstin")));
                    }
                    return new ServiceResponse(200, supplierRepository.save(existing));
                })
                .orElseGet(() -> new ServiceResponse(404, "Supplier not found: " + id));
    }

    @Transactional
    public ServiceResponse deleteSupplier(Long id) {
        if (id == null) {
            return new ServiceResponse(400, "Invalid supplier ID");
        }
        return supplierRepository.findById(id)
                .<ServiceResponse>map(existing -> {
                    existing.setDeleted(1);
                    existing.setActive(0);
                    supplierRepository.save(existing);
                    return new ServiceResponse(200, "Deleted");
                })
                .orElseGet(() -> new ServiceResponse(404, "Supplier not found: " + id));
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

    private String toStringOrNull(Object val) {
        if (val == null) return null;
        String s = val.toString().trim();
        return s.isEmpty() ? null : s;
    }
}