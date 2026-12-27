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


public class Brand {

    private Long brandId;
    private String brandCode;
    private String brandName;
    private Integer isActive;
    private Integer isDeleted;
    private Integer createdBy;
    private LocalDateTime createdAt;
    private Integer updatedBy;
    private LocalDateTime updatedAt;

    public Long getBrandId() { return brandId; }
    public void setBrandId(Long brandId) { this.brandId = brandId; }

    public String getBrandCode() { return brandCode; }
    public void setBrandCode(String brandCode) { this.brandCode = brandCode; }

    public String getBrandName() { return brandName; }
    public void setBrandName(String brandName) { this.brandName = brandName; }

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

    public static Brand mapRow(ResultSet rs) throws SQLException {
        Brand b = new Brand();
        b.setBrandId(rs.getLong("brand_id"));
        b.setBrandCode(rs.getString("brand_code"));
        b.setBrandName(rs.getString("brand_name"));
        b.setIsActive(rs.getInt("is_active"));
        b.setIsDeleted(rs.getInt("is_deleted"));
        b.setCreatedBy(rs.getInt("created_by"));
        Timestamp cAt = rs.getTimestamp("created_at");
        if (cAt != null) b.setCreatedAt(cAt.toLocalDateTime());
        int uBy = rs.getInt("updated_by");
        b.setUpdatedBy(rs.wasNull() ? null : uBy);
        Timestamp uAt = rs.getTimestamp("updated_at");
        if (uAt != null) b.setUpdatedAt(uAt.toLocalDateTime());
        return b;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static Map<String, Object> findAllBrandsJdbc(JdbcTemplate jdbcTemplate,
                                                        String brandName,
                                                        String brandCode,
                                                        String status,
                                                        String fromDate,
                                                        String toDate) {
        final int MAX_ROWS = GetMaxRow();
        printLog("MAX_ROWS = " + MAX_ROWS + ".......");

        StringBuilder whereSql = new StringBuilder(" WHERE COALESCE(b.is_deleted, 0) = 0");
        List<Object> params = new ArrayList<>();
        boolean hasFilter = false;

        if (brandName != null && !brandName.isBlank()) {
            whereSql.append(" AND LOWER(b.brand_name) LIKE LOWER(?)");
            params.add("%" + brandName.trim() + "%");
            hasFilter = true;
        }
        if (brandCode != null && !brandCode.isBlank()) {
            whereSql.append(" AND LOWER(COALESCE(b.brand_code, '')) LIKE LOWER(?)");
            params.add("%" + brandCode.trim() + "%");
            hasFilter = true;
        }
        if ("active".equalsIgnoreCase(status)) {
            whereSql.append(" AND b.is_active = 1");
            hasFilter = true;
        } else if ("inactive".equalsIgnoreCase(status)) {
            whereSql.append(" AND b.is_active = 0");
            hasFilter = true;
        }
        if (fromDate != null && !fromDate.isBlank()) {
            whereSql.append(" AND DATE(b.created_at) >= ?");
            params.add(fromDate.trim());
            hasFilter = true;
        }
        if (toDate != null && !toDate.isBlank()) {
            whereSql.append(" AND DATE(b.created_at) <= ?");
            params.add(toDate.trim());
            hasFilter = true;
        }

        long totalCount = -1L;
        boolean truncated = false;
        List<Object> queryParams = new ArrayList<>(params);

        StringBuilder sql = new StringBuilder("""
                SELECT b.brand_id,
                       b.brand_code,
                       b.brand_name,
                       b.is_active,
                       b.is_deleted,
                       b.created_by,
                       b.created_at,
                       b.updated_by,
                       b.updated_at,
                       COALESCE(u1.username, CAST(b.created_by AS CHAR)) AS created_by_name,
                       COALESCE(u2.username, CAST(b.updated_by AS CHAR)) AS updated_by_name
                FROM brand b
                LEFT JOIN user_name u1 ON u1.userid = b.created_by
                LEFT JOIN user_name u2 ON u2.userid = b.updated_by
                """);
        sql.append(whereSql);
        sql.append(" ORDER BY b.brand_id DESC");

        if (!hasFilter) {
            sql.append(" LIMIT ?");
            queryParams.add(MAX_ROWS);
        } else {
            String countSql = "SELECT COUNT(*) FROM brand b" + whereSql;
            Long totalCountObj = jdbcTemplate.queryForObject(countSql, Long.class, params.toArray());
            totalCount = totalCountObj != null ? totalCountObj : 0L;
            if (totalCount > MAX_ROWS) {
                truncated = true;
                sql.append(" LIMIT ?");
                queryParams.add(MAX_ROWS);
            }
        }

        List rows = jdbcTemplate.query(sql.toString(), (rs, rowNum) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            long id = rs.getLong("brand_id");
            int active = rs.getInt("is_active");
            m.put("brandId", id);
            m.put("brand_id", id);
            m.put("brandCode", rs.getString("brand_code"));
            m.put("brand_code", rs.getString("brand_code"));
            m.put("brandName", rs.getString("brand_name"));
            m.put("brand_name", rs.getString("brand_name"));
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
            return m;
        }, queryParams.toArray());

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("totalCount", hasFilter ? totalCount : rows.size());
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
            SELECT b.brand_id,
                   b.brand_code,
                   b.brand_name,
                   b.is_active,
                   b.is_deleted,
                   b.created_by,
                   b.created_at,
                   b.updated_by,
                   b.updated_at,
                   COALESCE(u1.username, CAST(b.created_by AS CHAR)) AS created_by_name,
                   COALESCE(u2.username, CAST(b.updated_by AS CHAR)) AS updated_by_name
            FROM brand b
            LEFT JOIN user_name u1 ON u1.userid = b.created_by
            LEFT JOIN user_name u2 ON u2.userid = b.updated_by
            WHERE b.brand_id = ? AND COALESCE(b.is_deleted, 0) = 0
            """, rs -> {
            Map<String, Object> m = new LinkedHashMap<>();
            long bid = rs.getLong("brand_id");
            int active = rs.getInt("is_active");
            m.put("brandId", bid);
            m.put("brandCode", rs.getString("brand_code"));
            m.put("brandName", rs.getString("brand_name"));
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


    public static String nextBrandCode(JdbcTemplate jdbcTemplate) {
        Long maxId = jdbcTemplate.queryForObject(
                "SELECT COALESCE(MAX(brand_id), 0) FROM brand", Long.class);
        long next = (maxId != null ? maxId : 0L) + 1L;
        return String.format("BRD-%03d", next);
    }

    public static int insertBrandJdbc(JdbcTemplate jdbcTemplate,
                                      String brandName,
                                      String brandCode,
                                      int isActive,
                                      int actorId) {
        return jdbcTemplate.update("""
                INSERT INTO brand (brand_code, brand_name, is_active, is_deleted, created_by, created_at)
                VALUES (?, ?, ?, 0, ?, NOW())
                """, brandCode, brandName, isActive, actorId);
    }

    public static int updateBrandJdbc(JdbcTemplate jdbcTemplate,
                                      long id,
                                      String brandName,
                                      String brandCode,
                                      int isActive,
                                      int actorId) {
        return jdbcTemplate.update("""
                UPDATE brand
                SET brand_name = ?,
                    brand_code = COALESCE(NULLIF(?, ''), brand_code),
                    is_active = ?,
                    updated_by = ?,
                    updated_at = NOW()
                WHERE brand_id = ? AND COALESCE(is_deleted, 0) = 0
                """, brandName, brandCode, isActive, actorId, id);
    }

    public static int softDeleteBrandJdbc(JdbcTemplate jdbcTemplate, long id, int actorId) {
        return jdbcTemplate.update("""
                UPDATE brand
                SET is_deleted = 1,
                    is_active = 0,
                    updated_by = ?,
                    updated_at = NOW()
                WHERE brand_id = ? AND COALESCE(is_deleted, 0) = 0
                """, actorId, id);
    }
}
