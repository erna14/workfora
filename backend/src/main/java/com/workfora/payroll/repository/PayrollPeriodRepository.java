package com.workfora.payroll.repository;

import com.workfora.payroll.domain.PayrollPeriod;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PayrollPeriodRepository extends JpaRepository<PayrollPeriod, UUID> {
    Page<PayrollPeriod> findByOrganizationId(UUID organizationId, Pageable pageable);
    List<PayrollPeriod> findAllByOrganizationIdOrderByStartDateAsc(UUID organizationId);
    Optional<PayrollPeriod> findByIdAndOrganizationId(UUID id, UUID organizationId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM PayrollPeriod p WHERE p.id = :id AND p.organizationId = :organizationId")
    Optional<PayrollPeriod> findForUpdate(@Param("id") UUID id, @Param("organizationId") UUID organizationId);
}
