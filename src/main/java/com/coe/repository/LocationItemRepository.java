package com.coe.repository;

import com.coe.entity.LocationItem;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LocationItemRepository extends JpaRepository<LocationItem, Long> {
}