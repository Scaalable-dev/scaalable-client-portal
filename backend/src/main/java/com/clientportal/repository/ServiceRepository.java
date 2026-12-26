package com.clientportal.repository;

import com.clientportal.entity.ServiceEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ServiceRepository extends JpaRepository<ServiceEntity, Long> {
    List<ServiceEntity> findByActiveTrueOrderByServiceIdAsc();
    List<ServiceEntity> findAllByOrderByServiceIdAsc();
    boolean existsByNameIgnoreCase(String name);
    boolean existsByNameIgnoreCaseAndServiceIdNot(String name, Long serviceId);
}
