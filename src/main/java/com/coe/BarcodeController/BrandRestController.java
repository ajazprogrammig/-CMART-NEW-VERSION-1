package com.coe.BarcodeController;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/brands")
@CrossOrigin(origins = "*")
public class BrandRestController {

    private final BrandItemRepository brandRepo;

    public BrandRestController(BrandItemRepository brandRepo) {
        this.brandRepo = brandRepo;
    }

    @GetMapping
    public List<BrandItem> getAll() {
        return brandRepo.findAll();
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody Map<String, Object> body) {
        String name = body.get("brandName") != null ? body.get("brandName").toString().trim() : "";
        if (name.isEmpty()) {
            return ResponseEntity.badRequest().body("Brand name is required");
        }

        BrandItem entity = new BrandItem();
        entity.setBrandName(name);
        long nextNum = brandRepo.count() + 1;
        entity.setBrandCode(String.format("BRD-%03d", nextNum));

        BrandItem saved = brandRepo.save(entity);
        return ResponseEntity.ok(saved);
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Optional<BrandItem> optional = brandRepo.findById(id);
        if (optional.isEmpty()) {
            return ResponseEntity.status(404).body("Brand not found: " + id);
        }

        BrandItem existing = optional.get();
        if (body.get("brandName") != null && !body.get("brandName").toString().trim().isEmpty()) {
            existing.setBrandName(body.get("brandName").toString().trim());
        }
        BrandItem updated = brandRepo.save(existing);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        if (!brandRepo.existsById(id)) {
            return ResponseEntity.status(404).body("Brand not found: " + id);
        }
        brandRepo.deleteById(id);
        return ResponseEntity.ok("Deleted");
    }
}