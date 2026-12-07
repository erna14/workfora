package com.workfora.payroll.repository;

import com.workfora.payroll.domain.EmployeeSalary;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EmployeeSalaryRepository extends JpaRepository<EmployeeSalary, UUID> {
    Optional<EmployeeSalary> findFirstByEmployeeIdAndEffectiveToIsNullOrderByEffectiveFromDesc(UUID employeeId);
    boolean existsByEmployeeIdAndEffectiveToIsNull(UUID employeeId);

    @Query("""
            SELECT s FROM EmployeeSalary s
            WHERE s.employeeId IN (
                SELECT e.id FROM Employee e
                WHERE e.organizationId = :organizationId
            )
            """)
    Page<EmployeeSalary> findByEmployeeOrganizationId(@Param("organizationId") UUID organizationId, Pageable pageable);

    @Query("""
            SELECT s FROM EmployeeSalary s
            WHERE s.effectiveTo IS NULL
              AND s.employeeId IN (
                  SELECT e.id FROM Employee e
                  WHERE e.organizationId = :organizationId
              )
            """)
    List<EmployeeSalary> findActiveByOrganizationId(@Param("organizationId") UUID organizationId);
}
