package com.coe.repository;

import com.coe.entity.UserName;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserNameRepository extends JpaRepository<UserName, Long> {
    Optional<UserName> findByEmailIdAndIsActiveAndIsDeleted(String emailId, Integer isActive, Integer isDeleted);
}