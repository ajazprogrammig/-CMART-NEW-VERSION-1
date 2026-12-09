package com.coe.service;

import com.coe.entity.CategoryItem;
import com.coe.repository.CategoryItemRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class CategoryService {

    private final CategoryItemRepository categoryRepo;

    public CategoryService(CategoryItemRepository categoryRepo) {
        this.categoryRepo = categoryRepo;
    }

    public List<CategoryItem> getAll() {
        return categoryRepo.findAll();
    }

    public ServiceResponse create(Map<String, Object> body) {
        String name = body.get("categoryName") != null ? body.get("categoryName").toString().trim() : "";
        if (name.isEmpty()) {
            return new ServiceResponse(400, "Category name is required");
        }
        CategoryItem entity = new CategoryItem();
        entity.setCategoryName(name);
        entity.setCategoryCode(String.format("CAT-%03d", categoryRepo.count() + 1));
        return new ServiceResponse(200, categoryRepo.save(entity));
    }

    public ServiceResponse update(Long id, Map<String, Object> body) {
        Optional<CategoryItem> optional = categoryRepo.findById(id);
        if (optional.isEmpty()) {
            return new ServiceResponse(404, "Category not found: " + id);
        }
        CategoryItem existing = optional.get();
        if (body.get("categoryName") != null && !body.get("categoryName").toString().trim().isEmpty()) {
            existing.setCategoryName(body.get("categoryName").toString().trim());
        }
        return new ServiceResponse(200, categoryRepo.save(existing));
    }

    public ServiceResponse delete(Long id) {
        if (!categoryRepo.existsById(id)) {
            return new ServiceResponse(404, "Category not found: " + id);
        }
        categoryRepo.deleteById(id);
        return new ServiceResponse(200, "Deleted");
    }
}