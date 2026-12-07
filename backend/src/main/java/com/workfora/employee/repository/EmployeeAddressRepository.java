package com.workfora.employee.repository;

import com.workfora.employee.domain.EmployeeAddress;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmployeeAddressRepository extends JpaRepository<EmployeeAddress, UUID> {

    List<EmployeeAddress> findByOrganizationIdAndEmployeeIdOrderByPrimaryAddressDesc(UUID organizationId, UUID employeeId);

    Optional<EmployeeAddress> findByIdAndOrganizationIdAndEmployeeId(UUID id, UUID organizationId, UUID employeeId);

    Optional<EmployeeAddress> findByOrganizationIdAndEmployeeIdAndPrimaryAddressTrue(UUID organizationId, UUID employeeId);
}
