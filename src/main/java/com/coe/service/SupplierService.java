package com.coe.service;

import com.coe.entity.Supplier;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class SupplierService {

    private final JdbcTemplate jdbcTemplate;

    public SupplierService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public Map<String, Object> getSupplierRowsWithLocation() {
        return getSupplierRowsWithLocation(null, null, null, null, null, null, null);
    }

    public Map<String, Object> getSupplierRowsWithLocation(String supplierName,
                                                           String supplierCode,
                                                           String mobile,
                                                           String email,
                                                           String status,
                                                           String fromDate,
                                                           String toDate) {
        return Supplier.findAllSuppliersJdbc(
                jdbcTemplate, supplierName, supplierCode, mobile, email, status, fromDate, toDate
        );
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public ServiceResponse createSupplier(Map body, Integer actorId) {
        String name = str(body, "supplierName", "supplier_name", "name");
        if (name.isEmpty()) {
            return new ServiceResponse(400, Map.of("message", "Supplier name is required."));
        }

        String code = str(body, "supplierCode", "supplier_code");
        if (code.isEmpty()) {
            code = Supplier.nextSupplierCode(jdbcTemplate);
        }

        String contactPerson = str(body, "contactPerson", "contact_person");
        String mobile = str(body, "mobile");
        String email = str(body, "email");
        long locationId = parseLong(body, 1L, "locationId", "location_id");
        int isActive = parseActive(body, 1);
        long actor = (actorId != null && actorId > 0) ? actorId : 1L;

        try {
            Supplier.insertSupplierJdbc(
                    jdbcTemplate, name, code, contactPerson, mobile, email, locationId, isActive, actor
            );
        } catch (DuplicateKeyException ex) {
            return new ServiceResponse(409, Map.of("message", "Supplier code already exists."));
        }

        Long id = jdbcTemplate.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
        Map out = new LinkedHashMap();
        out.put("supplierId", id);
        out.put("supplierCode", code);
        out.put("supplierName", name);
        out.put("contactPerson", contactPerson);
        out.put("mobile", mobile);
        out.put("email", email);
        out.put("locationId", locationId);
        out.put("isActive", isActive);
        out.put("message", "Supplier saved.");
        return new ServiceResponse(200, out);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public ServiceResponse updateSupplier(long id, Map body, Integer actorId) {
        String name = str(body, "supplierName", "supplier_name", "name");
        if (name.isEmpty()) {
            return new ServiceResponse(400, Map.of("message", "Supplier name is required."));
        }

        String code = str(body, "supplierCode", "supplier_code");
        String contactPerson = str(body, "contactPerson", "contact_person");
        String mobile = str(body, "mobile");
        String email = str(body, "email");
        long locationId = parseLong(body, 1L, "locationId", "location_id");
        int isActive = parseActive(body, 1);
        long actor = (actorId != null && actorId > 0) ? actorId : 1L;

        int updated;
        try {
            updated = Supplier.updateSupplierJdbc(
                    jdbcTemplate, id, name, code, contactPerson, mobile, email, locationId, isActive, actor
            );
        } catch (DuplicateKeyException ex) {
            return new ServiceResponse(409, Map.of("message", "Supplier code already exists."));
        }

        if (updated == 0) {
            return new ServiceResponse(404, Map.of("message", "Supplier not found: " + id));
        }

        Map out = new LinkedHashMap();
        out.put("supplierId", id);
        out.put("supplierCode", code);
        out.put("supplierName", name);
        out.put("contactPerson", contactPerson);
        out.put("mobile", mobile);
        out.put("email", email);
        out.put("locationId", locationId);
        out.put("isActive", isActive);
        out.put("message", "Supplier updated.");
        return new ServiceResponse(200, out);
    }

    public ServiceResponse deleteSupplier(long id, Integer actorId) {
        long actor = (actorId != null && actorId > 0) ? actorId : 1L;
        int deleted = Supplier.softDeleteSupplierJdbc(jdbcTemplate, id, actor);
        if (deleted == 0) {
            return new ServiceResponse(404, Map.of("message", "Supplier not found: " + id));
        }
        return new ServiceResponse(200, Map.of("deleted", true, "supplierId", id));
    }

    @SuppressWarnings("rawtypes")
    private String str(Map body, String... keys) {
        if (body == null) return "";
        for (String k : keys) {
            Object v = body.get(k);
            if (v != null && !v.toString().trim().isEmpty()) {
                return v.toString().trim();
            }
        }
        return "";
    }

    @SuppressWarnings("rawtypes")
    private long parseLong(Map body, long fallback, String... keys) {
        if (body == null) return fallback;
        for (String k : keys) {
            Object v = body.get(k);
            if (v != null && !v.toString().trim().isEmpty()) {
                try {
                    return Long.parseLong(v.toString().trim());
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return fallback;
    }

    @SuppressWarnings("rawtypes")
    private int parseActive(Map body, int fallback) {
        if (body == null) return fallback;
        Object raw = body.containsKey("isActive") ? body.get("isActive")
                : (body.containsKey("is_active") ? body.get("is_active") : body.get("active"));
        if (raw == null) return fallback;
        if (raw instanceof Boolean b) return b ? 1 : 0;
        if (raw instanceof Number n) return n.intValue() == 0 ? 0 : 1;
        String s = raw.toString().trim().toLowerCase();
        if ("0".equals(s) || "false".equals(s) || "inactive".equals(s)) return 0;
        return 1;
    }
}
