package com.coe.BarcodeController;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/suppliers")
@CrossOrigin(origins = "*")
public class SupplierRestController {

    private final SupplierItemRepository supplierRepo;
    private final LocationItemRepository locationRepo;

    public SupplierRestController(SupplierItemRepository supplierRepo, LocationItemRepository locationRepo) {
        this.supplierRepo = supplierRepo;
        this.locationRepo = locationRepo;
    }

    @GetMapping
    public List<SupplierItem> getAll() {
        return supplierRepo.findAll();
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody Map<String, Object> body) {
        String name = toStringOrNull(body.get("supplierName"));
        if (name == null) {
            return ResponseEntity.badRequest().body("Supplier Name is required.");
        }

        String country = toStringOrNull(body.get("country"));
        String state = toStringOrNull(body.get("state"));
        String district = toStringOrNull(body.get("district"));
        String city = toStringOrNull(body.get("city"));
        String pincode = toStringOrNull(body.get("pincode"));
        String localArea = toStringOrNull(body.get("localArea"));

        boolean locationExists = locationRepo.findAll().stream().anyMatch(loc -> {
            boolean cOk = country == null || country.equalsIgnoreCase(nvl(loc.getCountry()));
            boolean sOk = state == null || state.equalsIgnoreCase(nvl(loc.getState()));
            boolean dOk = district == null || district.equalsIgnoreCase(nvl(loc.getDistrict()));
            boolean ciOk = city == null || city.equalsIgnoreCase(nvl(loc.getCity()));
            boolean pOk = pincode == null || pincode.equalsIgnoreCase(nvl(loc.getPincode()));
            boolean aOk = localArea == null || localArea.equalsIgnoreCase(nvl(loc.getLocalArea()));
            return cOk && sOk && dOk && ciOk && pOk && aOk && (state != null || city != null || pincode != null);
        });

        if (!locationExists) {
            return ResponseEntity.badRequest().body("Selected location does not exist in Location table. Create Location first.");
        }

        SupplierItem item = new SupplierItem();
        item.setSupplierCode(String.format("SUP-%03d", supplierRepo.count() + 1));
        item.setSupplierName(name);
        item.setContactPerson(toStringOrNull(body.get("contactPerson")));
        item.setMobile(toStringOrNull(body.get("mobile")));
        item.setEmail(toStringOrNull(body.get("email")));
        item.setAddress(toStringOrNull(body.get("address")));
        item.setCity(city);
        item.setState(state);
        item.setPincode(pincode);
        item.setGstin(toStringOrNull(body.get("gstin")));

        return ResponseEntity.ok(supplierRepo.save(item));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Optional<SupplierItem> opt = supplierRepo.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.status(404).body("Supplier not found: " + id);
        }
        SupplierItem existing = opt.get();
        if (toStringOrNull(body.get("supplierName")) != null) existing.setSupplierName(toStringOrNull(body.get("supplierName")));
        if (body.get("mobile") != null) existing.setMobile(toStringOrNull(body.get("mobile")));
        if (body.get("city") != null) existing.setCity(toStringOrNull(body.get("city")));
        if (body.get("state") != null) existing.setState(toStringOrNull(body.get("state")));
        if (body.get("pincode") != null) existing.setPincode(toStringOrNull(body.get("pincode")));
        if (body.get("gstin") != null) existing.setGstin(toStringOrNull(body.get("gstin")));
        return ResponseEntity.ok(supplierRepo.save(existing));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        if (!supplierRepo.existsById(id)) {
            return ResponseEntity.status(404).body("Supplier not found: " + id);
        }
        supplierRepo.deleteById(id);
        return ResponseEntity.ok("Deleted");
    }

    private String nvl(String s) {
        return s == null ? "" : s.trim();
    }

    private String toStringOrNull(Object val) {
        if (val == null) return null;
        String s = val.toString().trim();
        return s.isEmpty() ? null : s;
    }
}