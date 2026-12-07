package com.workfora.employee.repository;

import com.workfora.employee.domain.EmployeeObligation;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EmployeeObligationRepository extends JpaRepository<EmployeeObligation, UUID> {

    List<EmployeeObligation> findByOrganizationIdAndEmployeeId(UUID organizationId, UUID employeeId);

    Optional<EmployeeObligation> findByIdAndOrganizationIdAndEmployeeId(
            UUID id,
            UUID organizationId,
            UUID employeeId
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT o FROM EmployeeObligation o
            WHERE o.id = :id AND o.organizationId = :organizationId AND o.employeeId = :employeeId
            """)
    Optional<EmployeeObligation> findForUpdate(
            @Param("id") UUID id,
            @Param("organizationId") UUID organizationId,
            @Param("employeeId") UUID employeeId
    );
}
