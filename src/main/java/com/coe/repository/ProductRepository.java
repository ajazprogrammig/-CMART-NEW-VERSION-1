package com.coe.repository;


import org.springframework.data.jpa.repository.JpaRepository;

import com.coe.entity.Product;

public interface ProductRepository
        extends JpaRepository<Product, Long> {

    boolean existsByQrCode(String qrCode);
}
