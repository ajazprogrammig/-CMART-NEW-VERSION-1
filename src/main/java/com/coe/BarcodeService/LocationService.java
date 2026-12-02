package com.coe.BarcodeService;

import com.coe.Entity.Location;
import com.coe.ProductRepository.LocationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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
}