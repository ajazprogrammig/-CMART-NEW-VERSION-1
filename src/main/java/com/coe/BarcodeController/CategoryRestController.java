package com.coe.BarcodeController;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/categories")
@CrossOrigin(origins = "*")
public class CategoryRestController {

    private final CategoryItemRepository categoryRepo;

    public CategoryRestController(CategoryItemRepository categoryRepo) {
        this.categoryRepo = categoryRepo;
    }

    @GetMapping
    public List<CategoryItem> getAll() {
        return categoryRepo.findAll();
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody Map<String, Object> body) {
        String name = body.get("categoryName") != null ? body.get("categoryName").toString().trim() : "";
        if (name.isEmpty()) {
            return ResponseEntity.badRequest().body("Category name is required");
        }

        CategoryItem entity = new CategoryItem();
        entity.setCategoryName(name);
        long nextNum = categoryRepo.count() + 1;
        entity.setCategoryCode(String.format("CAT-%03d", nextNum));

        CategoryItem saved = categoryRepo.save(entity);
        return ResponseEntity.ok(saved);
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Optional<CategoryItem> optional = categoryRepo.findById(id);
        if (optional.isEmpty()) {
            return ResponseEntity.status(404).body("Category not found: " + id);
        }

        CategoryItem existing = optional.get();
        if (body.get("categoryName") != null && !body.get("categoryName").toString().trim().isEmpty()) {
            existing.setCategoryName(body.get("categoryName").toString().trim());
        }
        CategoryItem updated = categoryRepo.save(existing);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        if (!categoryRepo.existsById(id)) {
            return ResponseEntity.status(404).body("Category not found: " + id);
        }
        categoryRepo.deleteById(id);
        return ResponseEntity.ok("Deleted");
    }
}