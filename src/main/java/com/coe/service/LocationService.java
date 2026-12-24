package com.coe.service;

import com.coe.entity.Location;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class LocationService {

    private final JdbcTemplate jdbcTemplate;

    public LocationService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @SuppressWarnings("rawtypes")
    public Map<String, Object> getAllLocations() {
        return getAllLocations(null, null, null, null, null, null, null);
    }


    @SuppressWarnings("unchecked")
    public Map<String, Object> getAllLocations(String city,
                                               String state,
                                               String district,
                                               String pincode,
                                               String status,
                                               String fromDate,
                                               String toDate) {
        return Location.findAllLocationsJdbc(jdbcTemplate, city, state, district, pincode, status, fromDate, toDate);
    }


    @SuppressWarnings({"rawtypes", "unchecked"})
    public ServiceResponse getLocationById(long id) {
        Map row = Location.findByIdJdbc(jdbcTemplate, id);
        if (row == null) {
            return new ServiceResponse(404, Map.of("message", "Location not found: " + id));
        }
        return new ServiceResponse(200, row);
    }

    @SuppressWarnings("rawtypes")
    public ServiceResponse create(Map body) {
        return create(body, 1);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public ServiceResponse create(Map body, Integer actorId) {
        String country = str(body, "country");
        if (country.isEmpty()) country = "India";
        String state = str(body, "state");
        String district = str(body, "district");
        String city = str(body, "city");
        String pincode = str(body, "pincode");
        String localArea = str(body, "localArea", "local_area");
        String districtCode = str(body, "districtCode", "district_code");
        String stateCode = str(body, "stateCode", "state_code");

        if (city.isEmpty() && state.isEmpty() && localArea.isEmpty()) {
            return new ServiceResponse(400, Map.of("message", "At least City, State, or Local Area is required."));
        }

        int isActive = parseActive(body, 1);
        int actor = (actorId != null && actorId > 0) ? actorId : 1;

        Location.insertLocationJdbc(jdbcTemplate, country, state, district, city, pincode,
                localArea, districtCode, stateCode, isActive, actor);

        Long id = jdbcTemplate.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
        Map out = new LinkedHashMap();
        out.put("locationId", id);
        out.put("country", country);
        out.put("state", state);
        out.put("district", district);
        out.put("city", city);
        out.put("pincode", pincode);
        out.put("localArea", localArea);
        out.put("isActive", isActive);
        out.put("message", "Location saved.");
        return new ServiceResponse(200, out);
    }

    @SuppressWarnings("rawtypes")
    public ServiceResponse update(long id, Map body) {
        return update(id, body, 1);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public ServiceResponse update(long id, Map body, Integer actorId) {
        String country = str(body, "country");
        if (country.isEmpty()) country = "India";
        String state = str(body, "state");
        String district = str(body, "district");
        String city = str(body, "city");
        String pincode = str(body, "pincode");
        String localArea = str(body, "localArea", "local_area");
        String districtCode = str(body, "districtCode", "district_code");
        String stateCode = str(body, "stateCode", "state_code");

        int isActive = parseActive(body, 1);
        int actor = (actorId != null && actorId > 0) ? actorId : 1;

        int updated = Location.updateLocationJdbc(jdbcTemplate, id, country, state, district, city, pincode,
                localArea, districtCode, stateCode, isActive, actor);
        if (updated == 0) {
            return new ServiceResponse(404, Map.of("message", "Location not found: " + id));
        }

        Map out = new LinkedHashMap();
        out.put("locationId", id);
        out.put("country", country);
        out.put("state", state);
        out.put("district", district);
        out.put("city", city);
        out.put("pincode", pincode);
        out.put("localArea", localArea);
        out.put("isActive", isActive);
        out.put("message", "Location updated.");
        return new ServiceResponse(200, out);
    }

    public ServiceResponse delete(long id) {
        return delete(id, 1);
    }

    public ServiceResponse delete(long id, Integer actorId) {
        int actor = (actorId != null && actorId > 0) ? actorId : 1;
        int deleted = Location.softDeleteLocationJdbc(jdbcTemplate, id, actor);
        if (deleted == 0) {
            return new ServiceResponse(404, Map.of("message", "Location not found: " + id));
        }
        return new ServiceResponse(200, Map.of("deleted", true, "locationId", id));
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
