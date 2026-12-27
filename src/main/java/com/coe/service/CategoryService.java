package com.coe.service;

import com.coe.entity.Category;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class CategoryService {

    private final JdbcTemplate jdbcTemplate;

    public CategoryService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> getAll() {
        return getAll(null, null, null, null, null);
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> getAll(String categoryName,
                                      String categoryCode,
                                      String status,
                                      String fromDate,
                                      String toDate) {
        return Category.findAllCategoriesJdbc(jdbcTemplate, categoryName, categoryCode, status, fromDate, toDate);
    }

    public ServiceResponse getById(long id) {
        Map<String, Object> row = Category.findByIdJdbc(jdbcTemplate, id);
        if (row == null) {
            return new ServiceResponse(404, Map.of("message", "Category not found: " + id));
        }
        return new ServiceResponse(200, row);
    }

    public ServiceResponse create(Map<String, Object> body) {
        return create(body, 1);
    }

    public ServiceResponse create(Map<String, Object> body, Integer actorId) {
        String name = str(body, "categoryName", "category_name", "name");
        if (name.isEmpty()) {
            return new ServiceResponse(400, Map.of("message", "Category name is required."));
        }

        String code = str(body, "categoryCode", "category_code");
        if (code.isEmpty()) {
            code = Category.nextCategoryCode(jdbcTemplate);
        }

        int isActive = parseActive(body, 1);
        int actor = (actorId != null && actorId > 0) ? actorId : 1;

        Category.insertCategoryJdbc(jdbcTemplate, name, code, isActive, actor);

        Long id = jdbcTemplate.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("categoryId", id);
        out.put("categoryCode", code);
        out.put("categoryName", name);
        out.put("isActive", isActive);
        out.put("message", "Category saved.");
        return new ServiceResponse(200, out);
    }

    public ServiceResponse update(long id, Map<String, Object> body) {
        return update(id, body, 1);
    }

    public ServiceResponse update(long id, Map<String, Object> body, Integer actorId) {
        String name = str(body, "categoryName", "category_name", "name");
        if (name.isEmpty()) {
            return new ServiceResponse(400, Map.of("message", "Category name is required."));
        }

        String code = str(body, "categoryCode", "category_code");
        int isActive = parseActive(body, 1);
        int actor = (actorId != null && actorId > 0) ? actorId : 1;

        int updated = Category.updateCategoryJdbc(jdbcTemplate, id, name, code, isActive, actor);
        if (updated == 0) {
            return new ServiceResponse(404, Map.of("message", "Category not found: " + id));
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("categoryId", id);
        out.put("categoryCode", code);
        out.put("categoryName", name);
        out.put("isActive", isActive);
        out.put("message", "Category updated.");
        return new ServiceResponse(200, out);
    }

    public ServiceResponse delete(long id) {
        return delete(id, 1);
    }

    public ServiceResponse delete(long id, Integer actorId) {
        int actor = (actorId != null && actorId > 0) ? actorId : 1;
        int deleted = Category.softDeleteCategoryJdbc(jdbcTemplate, id, actor);
        if (deleted == 0) {
            return new ServiceResponse(404, Map.of("message", "Category not found: " + id));
        }
        return new ServiceResponse(200, Map.of("deleted", true, "categoryId", id));
    }

    private String str(Map<String, Object> body, String... keys) {
        if (body == null) return "";
        for (String k : keys) {
            Object v = body.get(k);
            if (v != null && !v.toString().trim().isEmpty()) {
                return v.toString().trim();
            }
        }
        return "";
    }

    private int parseActive(Map<String, Object> body, int fallback) {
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
