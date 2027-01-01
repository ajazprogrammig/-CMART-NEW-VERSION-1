package com.coe.entity;

import org.springframework.jdbc.core.JdbcTemplate;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import static com.coe.util.Common.*;


public class Category {

    private Long categoryId;
    private String categoryCode;
    private String categoryName;
    private Integer isActive;
    private Integer isDeleted;
    private Integer createdBy;
    private LocalDateTime createdAt;
    private Integer updatedBy;
    private LocalDateTime updatedAt;

    public Long getCategoryId() { return categoryId; }
    public void setCategoryId(Long categoryId) { this.categoryId = categoryId; }

    public String getCategoryCode() { return categoryCode; }
    public void setCategoryCode(String categoryCode) { this.categoryCode = categoryCode; }

    public String getCategoryName() { return categoryName; }
    public void setCategoryName(String categoryName) { this.categoryName = categoryName; }

    public Integer getIsActive() { return isActive; }
    public void setIsActive(Integer isActive) { this.isActive = isActive; }

    public Integer getIsDeleted() { return isDeleted; }
    public void setIsDeleted(Integer isDeleted) { this.isDeleted = isDeleted; }

    public Integer getCreatedBy() { return createdBy; }
    public void setCreatedBy(Integer createdBy) { this.createdBy = createdBy; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public Integer getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(Integer updatedBy) { this.updatedBy = updatedBy; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }

    public static Category mapRow(ResultSet rs) throws SQLException {
        Category c = new Category();
        c.setCategoryId(rs.getLong("category_id"));
        c.setCategoryCode(rs.getString("category_code"));
        c.setCategoryName(rs.getString("category_name"));
        c.setIsActive(rs.getInt("is_active"));
        c.setIsDeleted(rs.getInt("is_deleted"));
        c.setCreatedBy(rs.getInt("created_by"));
        Timestamp cAt = rs.getTimestamp("created_at");
        if (cAt != null) c.setCreatedAt(cAt.toLocalDateTime());
        int uBy = rs.getInt("updated_by");
        c.setUpdatedBy(rs.wasNull() ? null : uBy);
        Timestamp uAt = rs.getTimestamp("updated_at");
        if (uAt != null) c.setUpdatedAt(uAt.toLocalDateTime());
        return c;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static Map<String, Object> findAllCategoriesJdbc(JdbcTemplate jdbcTemplate,
                                                            String categoryName,
                                                            String categoryCode,
                                                            String status,
                                                            String fromDate,
                                                            String toDate) {
        final int MAX_ROWS = GetMaxRow();
        printLog("MAX_ROWS = " + MAX_ROWS + ".......");

        StringBuilder whereSql = new StringBuilder(" WHERE COALESCE(c.is_deleted, 0) = 0");
        List<Object> params = new ArrayList<>();
        boolean hasFilter = false;

        if (categoryName != null && !categoryName.isBlank()) {
            whereSql.append(" AND LOWER(c.category_name) LIKE LOWER(?)");
            params.add("%" + categoryName.trim() + "%");
            hasFilter = true;
        }
        if (categoryCode != null && !categoryCode.isBlank()) {
            whereSql.append(" AND LOWER(COALESCE(c.category_code, '')) LIKE LOWER(?)");
            params.add("%" + categoryCode.trim() + "%");
            hasFilter = true;
        }
        if ("active".equalsIgnoreCase(status)) {
            whereSql.append(" AND c.is_active = 1");
            hasFilter = true;
        } else if ("inactive".equalsIgnoreCase(status)) {
            whereSql.append(" AND c.is_active = 0");
            hasFilter = true;
        }
        if (fromDate != null && !fromDate.isBlank()) {
            whereSql.append(" AND DATE(c.created_at) >= ?");
            params.add(fromDate.trim());
            hasFilter = true;
        }
        if (toDate != null && !toDate.isBlank()) {
            whereSql.append(" AND DATE(c.created_at) <= ?");
            params.add(toDate.trim());
            hasFilter = true;
        }

        long totalCount = -1L;
        boolean truncated = false;
        List<Object> queryParams = new ArrayList<>(params);

        StringBuilder sql = new StringBuilder("""
            SELECT c.category_id,
                   c.category_code,
                   c.category_name,
                   c.is_active,
                   c.is_deleted,
                   c.created_by,
                   c.created_at,
                   c.updated_by,
                   c.updated_at,
                   COALESCE(u1.username, CAST(c.created_by AS CHAR)) AS created_by_name,
                   COALESCE(u2.username, CAST(c.updated_by AS CHAR)) AS updated_by_name
            FROM categories c
            LEFT JOIN user_name u1 ON u1.userid = c.created_by
            LEFT JOIN user_name u2 ON u2.userid = c.updated_by
            """);
        sql.append(whereSql);
        sql.append(" ORDER BY c.category_id DESC");

        if (!hasFilter) {
            sql.append(" LIMIT ?");
            queryParams.add(MAX_ROWS);
        } else {
            String countSql = "SELECT COUNT(*) FROM categories c" + whereSql;
            Long totalCountObj = jdbcTemplate.queryForObject(countSql, Long.class, params.toArray());
            totalCount = totalCountObj != null ? totalCountObj : 0L;
            if (totalCount > MAX_ROWS) {
                truncated = true;
                sql.append(" LIMIT ?");
                queryParams.add(MAX_ROWS);
            }
        }

        List rows = new ArrayList();
        jdbcTemplate.query(sql.toString(), rs -> {
            Map m = new LinkedHashMap();
            long id = rs.getLong("category_id");
            int active = rs.getInt("is_active");
            m.put("categoryId", id);
            m.put("category_id", id);
            m.put("categoryCode", rs.getString("category_code"));
            m.put("category_code", rs.getString("category_code"));
            m.put("categoryName", rs.getString("category_name"));
            m.put("category_name", rs.getString("category_name"));
            m.put("isActive", active);
            m.put("is_active", active);
            m.put("status", active == 1 ? "Active" : "Inactive");
            m.put("createdBy", rs.getInt("created_by"));
            m.put("createdByName", rs.getString("created_by_name"));
            m.put("createdAt", rs.getTimestamp("created_at"));
            m.put("created_at", rs.getTimestamp("created_at"));
            m.put("updatedBy", rs.getObject("updated_by"));
            m.put("updatedByName", rs.getString("updated_by_name"));
            m.put("updatedAt", rs.getTimestamp("updated_at"));
            m.put("updated_at", rs.getTimestamp("updated_at"));
            rows.add(m);
        }, queryParams.toArray());

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("totalCount", hasFilter ? totalCount : rows.size());
        resp.put("maxRows", MAX_ROWS);
        resp.put("truncated", truncated);
        if (truncated) {
            resp.put("message", "Showing first " + MAX_ROWS + " of " + totalCount + " matching records. Refine your filters to view specific entries.");
        }
        resp.put("data", rows);
        return resp;

    }


    public static Map<String, Object> findByIdJdbc(JdbcTemplate jdbcTemplate, long id) {
        Map<String, Object>[] holder = new LinkedHashMap[1];
        jdbcTemplate.query("""
                SELECT c.category_id,
                       c.category_code,
                       c.category_name,
                       c.is_active,
                       c.is_deleted,
                       c.created_by,
                       c.created_at,
                       c.updated_by,
                       c.updated_at,
                       COALESCE(u1.username, CAST(c.created_by AS CHAR)) AS created_by_name,
                       COALESCE(u2.username, CAST(c.updated_by AS CHAR)) AS updated_by_name
                FROM categories c
                LEFT JOIN user_name u1 ON u1.userid = c.created_by
                LEFT JOIN user_name u2 ON u2.userid = c.updated_by
                WHERE c.category_id = ? AND COALESCE(c.is_deleted, 0) = 0
                """, rs -> {
            Map<String, Object> m = new LinkedHashMap<>();
            long cid = rs.getLong("category_id");
            int active = rs.getInt("is_active");
            m.put("categoryId", cid);
            m.put("categoryCode", rs.getString("category_code"));
            m.put("categoryName", rs.getString("category_name"));
            m.put("isActive", active);
            m.put("status", active == 1 ? "Active" : "Inactive");
            m.put("createdBy", rs.getInt("created_by"));
            m.put("createdByName", rs.getString("created_by_name"));
            m.put("createdAt", rs.getTimestamp("created_at"));
            m.put("updatedBy", rs.getObject("updated_by"));
            m.put("updatedByName", rs.getString("updated_by_name"));
            m.put("updatedAt", rs.getTimestamp("updated_at"));
            holder[0] = m;
        }, id);
        return holder[0];
    }

    public static String nextCategoryCode(JdbcTemplate jdbcTemplate) {
        Long maxId = jdbcTemplate.queryForObject(
                "SELECT COALESCE(MAX(category_id), 0) FROM categories", Long.class);
        long next = (maxId != null ? maxId : 0L) + 1L;
        return String.format("CAT-%03d", next);
    }

    public static int insertCategoryJdbc(JdbcTemplate jdbcTemplate,
                                         String categoryName,
                                         String categoryCode,
                                         int isActive,
                                         int actorId) {
        return jdbcTemplate.update("""
                INSERT INTO categories (category_code, category_name, is_active, is_deleted, created_by, created_at)
                VALUES (?, ?, ?, 0, ?, NOW())
                """, categoryCode, categoryName, isActive, actorId);
    }

    public static int updateCategoryJdbc(JdbcTemplate jdbcTemplate,
                                         long id,
                                         String categoryName,
                                         String categoryCode,
                                         int isActive,
                                         int actorId) {
        return jdbcTemplate.update("""
                UPDATE categories
                SET category_name = ?,
                    category_code = COALESCE(NULLIF(?, ''), category_code),
                    is_active = ?,
                    updated_by = ?,
                    updated_at = NOW()
                WHERE category_id = ? AND COALESCE(is_deleted, 0) = 0
                """, categoryName, categoryCode, isActive, actorId, id);
    }

    public static int softDeleteCategoryJdbc(JdbcTemplate jdbcTemplate, long id, int actorId) {
        return jdbcTemplate.update("""
                UPDATE categories
                SET is_deleted = 1,
                    is_active = 0,
                    updated_by = ?,
                    updated_at = NOW()
                WHERE category_id = ? AND COALESCE(is_deleted, 0) = 0
                """, actorId, id);
    }
}
