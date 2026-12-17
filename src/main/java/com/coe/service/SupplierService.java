package com.coe.service;

import com.coe.entity.Supplier;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

@Service
public class SupplierService {

    private final JdbcTemplate jdbcTemplate;

    public SupplierService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List getSupplierRowsWithLocation() {
        return Supplier.findSupplierRowsWithLocation(jdbcTemplate);
    }

    public List<Supplier> getAllActiveSuppliers() {
        return Supplier.findAllActiveSql(jdbcTemplate);
    }

    public ServiceResponse createSupplier(Map<String, Object> body, Integer actorId) {
        Map<String, Object> safeBody = body != null ? body : Map.of();

        Supplier supplier = new Supplier();
        supplier.setSupplierName(toStringOrNull(safeBody.get("supplierName")));
        supplier.setSupplierCode(toStringOrNull(safeBody.get("supplierCode")));
        supplier.setContactPerson(toStringOrNull(safeBody.get("contactPerson")));
        supplier.setMobile(toStringOrNull(safeBody.get("mobile")));
        supplier.setEmail(toStringOrNull(safeBody.get("email")));
        supplier.setLocationId(parseLongOrNull(safeBody.get("locationId")));
        supplier.setCreatedBy(actorId);

        List<String> errors = supplier.validate(true);
        if (!errors.isEmpty()) {
            return new ServiceResponse(400, Map.of(
                    "success", false,
                    "message", String.join(" ", errors),
                    "errors", errors
            ));
        }

        Supplier existing = Supplier.findActiveByNameIgnoreCaseSql(jdbcTemplate, supplier.getSupplierName());
        if (existing != null) {
            return new ServiceResponse(200, existing);
        }

        Supplier saved = supplier.insertSql(jdbcTemplate, actorId);
        return new ServiceResponse(200, saved);
    }

    public ServiceResponse updateSupplier(Long id, Map<String, Object> body, Integer actorId) {
        if (id == null) {
            return new ServiceResponse(400, "Invalid supplier ID");
        }
        Supplier existing = Supplier.findByIdSql(jdbcTemplate, id);
        if (existing == null) {
            return new ServiceResponse(404, "Supplier not found: " + id);
        }

        Map<String, Object> safeBody = body != null ? body : Map.of();

        if (safeBody.containsKey("supplierName")) {
            existing.setSupplierName(toStringOrNull(safeBody.get("supplierName")));
        }
        if (safeBody.containsKey("supplierCode")) {
            String code = toStringOrNull(safeBody.get("supplierCode"));
            if (code != null) {
                existing.setSupplierCode(code.toUpperCase());
            }
        }
        if (safeBody.containsKey("contactPerson")) {
            existing.setContactPerson(toStringOrNull(safeBody.get("contactPerson")));
        }
        if (safeBody.containsKey("mobile")) {
            existing.setMobile(toStringOrNull(safeBody.get("mobile")));
        }
        if (safeBody.containsKey("email")) {
            existing.setEmail(toStringOrNull(safeBody.get("email")));
        }
        if (safeBody.containsKey("locationId")) {
            existing.setLocationId(parseLongOrNull(safeBody.get("locationId")));
        }

        existing.setUpdatedBy(actorId);

        List<String> errors = existing.validate(true);
        if (!errors.isEmpty()) {
            return new ServiceResponse(400, Map.of(
                    "success", false,
                    "message", String.join(" ", errors),
                    "errors", errors
            ));
        }

        return new ServiceResponse(200, existing.updateSql(jdbcTemplate, actorId));
    }

    public ServiceResponse deleteSupplier(Long id, Integer actorId) {
        if (id == null) {
            return new ServiceResponse(400, "Invalid supplier ID");
        }
        Supplier existing = Supplier.findByIdSql(jdbcTemplate, id);
        if (existing == null) {
            return new ServiceResponse(404, "Supplier not found: " + id);
        }
        boolean deleted = existing.softDeleteSql(jdbcTemplate, id, actorId);
        return deleted
                ? new ServiceResponse(200, "Deleted")
                : new ServiceResponse(500, "Failed to delete supplier");
    }

    private Long parseLongOrNull(Object val) {
        if (val == null) return null;
        try {
            return Long.valueOf(val.toString().trim());
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private String toStringOrNull(Object val) {
        if (val == null) return null;
        String s = val.toString().trim();
        return s.isEmpty() ? null : s;
    }
}