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
import java.util.Collections;


public class Location {

    private Long locationId;
    private String country;
    private String state;
    private String district;
    private String city;
    private String pincode;
    private String localArea;
    private String districtCode;
    private String stateCode;
    private Integer isActive;
    private Integer isDeleted;
    private Integer createdBy;
    private LocalDateTime createdAt;
    private Integer updatedBy;
    private LocalDateTime updatedAt;

    public Long getLocationId() { return locationId; }
    public void setLocationId(Long locationId) { this.locationId = locationId; }

    public String getCountry() { return country; }
    public void setCountry(String country) { this.country = country; }

    public String getState() { return state; }
    public void setState(String state) { this.state = state; }

    public String getDistrict() { return district; }
    public void setDistrict(String district) { this.district = district; }

    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }

    public String getPincode() { return pincode; }
    public void setPincode(String pincode) { this.pincode = pincode; }

    public String getLocalArea() { return localArea; }
    public void setLocalArea(String localArea) { this.localArea = localArea; }

    public String getDistrictCode() { return districtCode; }
    public void setDistrictCode(String districtCode) { this.districtCode = districtCode; }

    public String getStateCode() { return stateCode; }
    public void setStateCode(String stateCode) { this.stateCode = stateCode; }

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

    public static Location mapRow(ResultSet rs) throws SQLException {
        Location l = new Location();
        l.setLocationId(rs.getLong("location_id"));
        l.setCountry(rs.getString("country"));
        l.setState(rs.getString("state"));
        l.setDistrict(rs.getString("district"));
        l.setCity(rs.getString("city"));
        l.setPincode(rs.getString("pincode"));
        l.setLocalArea(rs.getString("local_area"));
        l.setDistrictCode(rs.getString("district_code"));
        l.setStateCode(rs.getString("state_code"));
        l.setIsActive(rs.getInt("is_active"));
        l.setIsDeleted(rs.getInt("is_deleted"));
        l.setCreatedBy(rs.getInt("created_by"));
        Timestamp cAt = rs.getTimestamp("created_at");
        if (cAt != null) l.setCreatedAt(cAt.toLocalDateTime());
        int uBy = rs.getInt("updated_by");
        l.setUpdatedBy(rs.wasNull() ? null : uBy);
        Timestamp uAt = rs.getTimestamp("updated_at");
        if (uAt != null) l.setUpdatedAt(uAt.toLocalDateTime());
        return l;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static Map<String, Object> findAllLocationsJdbc(JdbcTemplate jdbcTemplate,
                                                           String city,
                                                           String state,
                                                           String district,
                                                           String pincode,
                                                           String status,
                                                           String fromDate,
                                                           String toDate) {
        final int MAX_ROWS = GetMaxRow();

        printLog("MAX_ROWS = " + MAX_ROWS + ".......");
        StringBuilder whereSql = new StringBuilder(" WHERE COALESCE(l.is_deleted, 0) = 0");
        List<Object> params = new ArrayList<>();
        boolean hasFilter = false;

        if (city != null && !city.isBlank()) {
            whereSql.append(" AND LOWER(COALESCE(l.city, '')) LIKE LOWER(?)");
            params.add("%" + city.trim() + "%");
            hasFilter = true;
        }
        if (state != null && !state.isBlank()) {
            whereSql.append(" AND LOWER(COALESCE(l.state, '')) LIKE LOWER(?)");
            params.add("%" + state.trim() + "%");
            hasFilter = true;
        }
        if (district != null && !district.isBlank()) {
            whereSql.append(" AND LOWER(COALESCE(l.district, '')) LIKE LOWER(?)");
            params.add("%" + district.trim() + "%");
            hasFilter = true;
        }
        if (pincode != null && !pincode.isBlank()) {
            whereSql.append(" AND COALESCE(l.pincode, '') LIKE ?");
            params.add("%" + pincode.trim() + "%");
            hasFilter = true;
        }
        if ("active".equalsIgnoreCase(status)) {
            whereSql.append(" AND l.is_active = 1");
            hasFilter = true;
        } else if ("inactive".equalsIgnoreCase(status)) {
            whereSql.append(" AND l.is_active = 0");
            hasFilter = true;
        }
        if (fromDate != null && !fromDate.isBlank()) {
            whereSql.append(" AND DATE(l.created_at) >= ?");
            params.add(fromDate.trim());
            hasFilter = true;
        }
        if (toDate != null && !toDate.isBlank()) {
            whereSql.append(" AND DATE(l.created_at) <= ?");
            params.add(toDate.trim());
            hasFilter = true;
        }

        long totalCount = -1L;
        boolean truncated = false;
        List<Object> queryParams = new ArrayList<>(params);

        StringBuilder sql = new StringBuilder("""
            SELECT l.location_id,
                   l.country,
                   l.state,
                   l.district,
                   l.city,
                   l.pincode,
                   l.local_area,
                   l.district_code,
                   l.state_code,
                   l.is_active,
                   l.is_deleted,
                   l.created_by,
                   l.created_at,
                   l.updated_by,
                   l.updated_at,
                   COALESCE(u1.username, CAST(l.created_by AS CHAR)) AS created_by_name,
                   COALESCE(u2.username, CAST(l.updated_by AS CHAR)) AS updated_by_name
            FROM location l
            LEFT JOIN user_name u1 ON u1.userid = l.created_by
            LEFT JOIN user_name u2 ON u2.userid = l.updated_by
            """);
        sql.append(whereSql);
        sql.append(" ORDER BY l.location_id DESC");

        if (!hasFilter) {
            sql.append(" LIMIT ?");
            queryParams.add(MAX_ROWS);
        } else {
            String countSql = "SELECT COUNT(*) FROM location l" + whereSql;
            Long totalCountObj = jdbcTemplate.queryForObject(countSql, Long.class, params.toArray());
            totalCount = totalCountObj != null ? totalCountObj : 0L;
            if (totalCount > MAX_ROWS) {
                truncated = true;
                sql.append(" LIMIT ?");
                queryParams.add(MAX_ROWS);
            }
        }

        List rows = new ArrayList<>();
        jdbcTemplate.query(sql.toString(), rs -> {
            Map<String, Object> m = new LinkedHashMap<>();
            long id = rs.getLong("location_id");
            int active = rs.getInt("is_active");
            String country = rs.getString("country");
            String st = rs.getString("state");
            String dist = rs.getString("district");
            String ct = rs.getString("city");
            String pin = rs.getString("pincode");
            String area = rs.getString("local_area");

            m.put("locationId", id);
            m.put("location_id", id);
            m.put("country", country);
            m.put("state", st);
            m.put("district", dist);
            m.put("city", ct);
            m.put("pincode", pin);
            m.put("localArea", area);
            m.put("local_area", area);
            m.put("districtCode", rs.getString("district_code"));
            m.put("district_code", rs.getString("district_code"));
            m.put("stateCode", rs.getString("state_code"));
            m.put("state_code", rs.getString("state_code"));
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





    @SuppressWarnings({"rawtypes", "unchecked"})
    public static Map findByIdJdbc(JdbcTemplate jdbcTemplate, long id) {
        Map[] holder = new LinkedHashMap[1];
        jdbcTemplate.query("""
                SELECT l.location_id,
                       l.country,
                       l.state,
                       l.district,
                       l.city,
                       l.pincode,
                       l.local_area,
                       l.district_code,
                       l.state_code,
                       l.is_active,
                       l.is_deleted,
                       l.created_by,
                       l.created_at,
                       l.updated_by,
                       l.updated_at,
                       COALESCE(u1.username, CAST(l.created_by AS CHAR)) AS created_by_name,
                       COALESCE(u2.username, CAST(l.updated_by AS CHAR)) AS updated_by_name
                FROM location l
                LEFT JOIN user_name u1 ON u1.userid = l.created_by
                LEFT JOIN user_name u2 ON u2.userid = l.updated_by
                WHERE l.location_id = ? AND COALESCE(l.is_deleted, 0) = 0
                """, rs -> {
            Map m = new LinkedHashMap();
            long lid = rs.getLong("location_id");
            int active = rs.getInt("is_active");
            m.put("locationId", lid);
            m.put("country", rs.getString("country"));
            m.put("state", rs.getString("state"));
            m.put("district", rs.getString("district"));
            m.put("city", rs.getString("city"));
            m.put("pincode", rs.getString("pincode"));
            m.put("localArea", rs.getString("local_area"));
            m.put("districtCode", rs.getString("district_code"));
            m.put("stateCode", rs.getString("state_code"));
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

    public static int insertLocationJdbc(JdbcTemplate jdbcTemplate,
                                         String country,
                                         String state,
                                         String district,
                                         String city,
                                         String pincode,
                                         String localArea,
                                         String districtCode,
                                         String stateCode,
                                         int isActive,
                                         int actorId) {
        return jdbcTemplate.update("""
                INSERT INTO location (country, state, district, city, pincode, local_area,
                                      district_code, state_code, is_active, is_deleted, created_by, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, NOW())
                """, country, state, district, city, pincode, localArea, districtCode, stateCode, isActive, actorId);
    }

    public static int updateLocationJdbc(JdbcTemplate jdbcTemplate,
                                         long id,
                                         String country,
                                         String state,
                                         String district,
                                         String city,
                                         String pincode,
                                         String localArea,
                                         String districtCode,
                                         String stateCode,
                                         int isActive,
                                         int actorId) {
        return jdbcTemplate.update("""
                UPDATE location
                SET country = ?,
                    state = ?,
                    district = ?,
                    city = ?,
                    pincode = ?,
                    local_area = ?,
                    district_code = ?,
                    state_code = ?,
                    is_active = ?,
                    updated_by = ?,
                    updated_at = NOW()
                WHERE location_id = ? AND COALESCE(is_deleted, 0) = 0
                """, country, state, district, city, pincode, localArea, districtCode, stateCode, isActive, actorId, id);
    }

    public static int softDeleteLocationJdbc(JdbcTemplate jdbcTemplate, long id, int actorId) {
        return jdbcTemplate.update("""
                UPDATE location
                SET is_deleted = 1,
                    is_active = 0,
                    updated_by = ?,
                    updated_at = NOW()
                WHERE location_id = ? AND COALESCE(is_deleted, 0) = 0
                """, actorId, id);
    }
}
