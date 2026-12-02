package com.coe.BarcodeController;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/locations")
@CrossOrigin(origins = "*")
public class LocationRestController {

    private final LocationItemRepository locationRepo;

    public LocationRestController(LocationItemRepository locationRepo) {
        this.locationRepo = locationRepo;
    }

    @GetMapping
    public List<LocationItem> getAll() {
        return locationRepo.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getById(@PathVariable Long id) {
        Optional<LocationItem> opt = locationRepo.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.status(404).body("Location not found: " + id);
        }
        return ResponseEntity.ok(opt.get());
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody Map<String, Object> body) {
        String country = toStringOrDefault(body.get("country"), "India");
        String state = toStringOrNull(body.get("state"));
        String district = toStringOrNull(body.get("district"));
        String city = toStringOrNull(body.get("city"));
        String pincode = toStringOrNull(body.get("pincode"));
        String localArea = toStringOrNull(body.get("localArea"));

        LocationItem item = new LocationItem();
        item.setCountry(country);
        item.setState(state);
        item.setStateCode(makeCode(state, "ST"));
        item.setDistrict(district);
        item.setDistrictCode(makeCode(district, "DT"));
        item.setCity(city);
        item.setPincode(pincode);
        item.setLocalArea(localArea);

        return ResponseEntity.ok(locationRepo.save(item));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Optional<LocationItem> opt = locationRepo.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.status(404).body("Location not found: " + id);
        }
        LocationItem existing = opt.get();
        if (body.get("country") != null) existing.setCountry(toStringOrDefault(body.get("country"), "India"));
        if (body.get("state") != null) {
            String st = toStringOrNull(body.get("state"));
            existing.setState(st);
            existing.setStateCode(makeCode(st, "ST"));
        }
        if (body.get("district") != null) {
            String dt = toStringOrNull(body.get("district"));
            existing.setDistrict(dt);
            existing.setDistrictCode(makeCode(dt, "DT"));
        }
        if (body.get("city") != null) existing.setCity(toStringOrNull(body.get("city")));
        if (body.get("pincode") != null) existing.setPincode(toStringOrNull(body.get("pincode")));
        if (body.get("localArea") != null) existing.setLocalArea(toStringOrNull(body.get("localArea")));

        return ResponseEntity.ok(locationRepo.save(existing));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        if (!locationRepo.existsById(id)) {
            return ResponseEntity.status(404).body("Location not found: " + id);
        }
        locationRepo.deleteById(id);
        return ResponseEntity.ok("Deleted");
    }

    private String makeCode(String val, String fallbackPrefix) {
        if (val == null || val.isBlank()) return null;
        String letters = val.replaceAll("[^A-Za-z]", "").toUpperCase();
        if (letters.length() >= 3) return letters.substring(0, 3);
        if (!letters.isEmpty()) return letters;
        return fallbackPrefix;
    }

    private String toStringOrNull(Object val) {
        if (val == null) return null;
        String s = val.toString().trim();
        return s.isEmpty() ? null : s;
    }

    private String toStringOrDefault(Object val, String def) {
        String s = toStringOrNull(val);
        return s != null ? s : def;
    }
}