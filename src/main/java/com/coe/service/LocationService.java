package com.coe.service;

import com.coe.entity.Location;
import com.coe.repository.LocationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.Map;

import java.util.List;

@Service
public class LocationService {

    private final LocationRepository locationRepository;

    public LocationService(LocationRepository locationRepository) {
        this.locationRepository = locationRepository;
    }

    @Transactional
    public Location saveLocation(Location incoming) {
        String country = cleanOrDefault(incoming.getCountry(), "India");
        String state = cleanOrNull(incoming.getState());
        String district = cleanOrNull(incoming.getDistrict());
        String city = cleanOrNull(incoming.getCity());
        String pincode = cleanOrNull(incoming.getPincode());
        String localArea = cleanOrNull(incoming.getLocalArea());

        String existingStateCode = findExistingCodeForName(state, true);
        String existingDistrictCode = findExistingCodeForName(district, false);

        String stateCode = null;
        if (state != null) {
            stateCode = (existingStateCode != null)
                    ? existingStateCode
                    : generateNextCode("ST-", locationRepository.findAllStateCodes());
        }

        String districtCode = null;
        if (district != null) {
            districtCode = (existingDistrictCode != null)
                    ? existingDistrictCode
                    : generateNextCode("DST-", locationRepository.findAllDistrictCodes());
        }

        List<Location> existingList = locationRepository.findByDeletedAndActiveOrderByLocationIdDesc(0, 1);
        for (Location loc : existingList) {
            if (equalsIgnoreCaseSafe(loc.getCountry(), country)
                    && equalsIgnoreCaseSafe(loc.getState(), state)
                    && equalsIgnoreCaseSafe(loc.getDistrict(), district)
                    && equalsIgnoreCaseSafe(loc.getCity(), city)
                    && equalsIgnoreCaseSafe(loc.getPincode(), pincode)
                    && equalsIgnoreCaseSafe(loc.getLocalArea(), localArea)) {
                if (loc.getStateCode() == null && stateCode != null) {
                    loc.setStateCode(stateCode);
                }
                if (loc.getDistrictCode() == null && districtCode != null) {
                    loc.setDistrictCode(districtCode);
                }
                return locationRepository.save(loc);
            }
        }

        Location loc = new Location();
        loc.setCountry(country);
        loc.setState(state);
        loc.setStateCode(stateCode);
        loc.setDistrict(district);
        loc.setDistrictCode(districtCode);
        loc.setCity(city);
        loc.setPincode(pincode);
        loc.setLocalArea(localArea);
        loc.setActive(1);
        loc.setDeleted(0);
        return locationRepository.save(loc);
    }

    public List<Location> getAllLocations() {
        return locationRepository.findByDeletedAndActiveOrderByLocationIdDesc(0, 1);
    }

    private String findExistingCodeForName(String targetName, boolean isState) {
        if (targetName == null) return null;
        List<Location> list = locationRepository.findByDeletedAndActiveOrderByLocationIdDesc(0, 1);
        for (Location loc : list) {
            if (isState) {
                if (equalsIgnoreCaseSafe(loc.getState(), targetName)
                        && loc.getStateCode() != null
                        && !loc.getStateCode().isBlank()) {
                    return loc.getStateCode().trim();
                }
            } else {
                if (equalsIgnoreCaseSafe(loc.getDistrict(), targetName)
                        && loc.getDistrictCode() != null
                        && !loc.getDistrictCode().isBlank()) {
                    return loc.getDistrictCode().trim();
                }
            }
        }
        return null;
    }

    private synchronized String generateNextCode(String prefix, List<String> existingCodes) {
        long maxNum = 0;
        if (existingCodes != null) {
            for (String code : existingCodes) {
                if (code == null) continue;
                String trimmed = code.trim().toUpperCase();
                if (trimmed.startsWith(prefix)) {
                    String suffix = trimmed.substring(prefix.length()).trim();
                    try {
                        long num = Long.parseLong(suffix);
                        if (num > maxNum) {
                            maxNum = num;
                        }
                    } catch (NumberFormatException ignored) {
                    }
                }
            }
        }
        return String.format("%s%03d", prefix, maxNum + 1);
    }

    private String cleanOrNull(String val) {
        if (val == null) return null;
        String trimmed = val.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private String cleanOrDefault(String val, String def) {
        String c = cleanOrNull(val);
        return c != null ? c : def;
    }

    private boolean equalsIgnoreCaseSafe(String a, String b) {
        if (a == null && b == null) return true;
        if (a == null || b == null) return false;
        return a.trim().equalsIgnoreCase(b.trim());
    }

    public ServiceResponse getLocationById(Long id) {
        if (id == null) {
            return new ServiceResponse(400, "Invalid location ID");
        }
        return locationRepository.findById(id)
                .<ServiceResponse>map(loc -> new ServiceResponse(200, loc))
                .orElseGet(() -> new ServiceResponse(404, "Location not found: " + id));
    }

    @Transactional
    public ServiceResponse create(Map<String, Object> body) {
        Location incoming = new Location();
        incoming.setCountry(cleanOrDefault(body.get("country") != null ? body.get("country").toString() : null, "India"));
        incoming.setState(cleanOrNull(body.get("state") != null ? body.get("state").toString() : null));
        incoming.setDistrict(cleanOrNull(body.get("district") != null ? body.get("district").toString() : null));
        incoming.setCity(cleanOrNull(body.get("city") != null ? body.get("city").toString() : null));
        incoming.setPincode(cleanOrNull(body.get("pincode") != null ? body.get("pincode").toString() : null));
        incoming.setLocalArea(cleanOrNull(body.get("localArea") != null ? body.get("localArea").toString() : null));

        Location saved = saveLocation(incoming);
        return new ServiceResponse(200, saved);
    }

    @Transactional
    public ServiceResponse update(Long id, Map<String, Object> body) {
        if (id == null) {
            return new ServiceResponse(400, "Invalid location ID");
        }
        return locationRepository.findById(id)
                .<ServiceResponse>map(existing -> {
                    if (body.containsKey("country")) {
                        String c = body.get("country") != null ? body.get("country").toString() : null;
                        existing.setCountry(cleanOrDefault(c, "India"));
                    }
                    if (body.containsKey("state")) {
                        String st = cleanOrNull(body.get("state") != null ? body.get("state").toString() : null);
                        existing.setState(st);
                        existing.setStateCode(st != null
                                ? (findExistingCodeForName(st, true) != null
                                ? findExistingCodeForName(st, true)
                                : generateNextCode("ST-", locationRepository.findAllStateCodes()))
                                : null);
                    }
                    if (body.containsKey("district")) {
                        String dt = cleanOrNull(body.get("district") != null ? body.get("district").toString() : null);
                        existing.setDistrict(dt);
                        existing.setDistrictCode(dt != null
                                ? (findExistingCodeForName(dt, false) != null
                                ? findExistingCodeForName(dt, false)
                                : generateNextCode("DST-", locationRepository.findAllDistrictCodes()))
                                : null);
                    }
                    if (body.containsKey("city")) {
                        existing.setCity(cleanOrNull(body.get("city") != null ? body.get("city").toString() : null));
                    }
                    if (body.containsKey("pincode")) {
                        existing.setPincode(cleanOrNull(body.get("pincode") != null ? body.get("pincode").toString() : null));
                    }
                    if (body.containsKey("localArea")) {
                        existing.setLocalArea(cleanOrNull(body.get("localArea") != null ? body.get("localArea").toString() : null));
                    }
                    return new ServiceResponse(200, locationRepository.save(existing));
                })
                .orElseGet(() -> new ServiceResponse(404, "Location not found: " + id));
    }

    @Transactional
    public ServiceResponse delete(Long id) {
        if (id == null) {
            return new ServiceResponse(400, "Invalid location ID");
        }
        return locationRepository.findById(id)
                .<ServiceResponse>map(existing -> {
                    existing.setDeleted(1);
                    existing.setActive(0);
                    locationRepository.save(existing);
                    return new ServiceResponse(200, "Deleted");
                })
                .orElseGet(() -> new ServiceResponse(404, "Location not found: " + id));
    }
}