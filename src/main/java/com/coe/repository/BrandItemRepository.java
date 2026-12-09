package com.coe.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import com.coe.entity.BrandItem;

public interface BrandItemRepository extends JpaRepository<BrandItem, Long> {
}