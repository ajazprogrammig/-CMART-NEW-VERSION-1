package com.coe.repository;

import com.coe.entity.SupplierItem;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SupplierItemRepository extends JpaRepository<SupplierItem, Long> {
}