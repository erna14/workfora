package com.workfora.employee.repository;

import com.workfora.employee.domain.ContractStatus;
import com.workfora.employee.domain.EmployeeContract;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmployeeContractRepository extends JpaRepository<EmployeeContract, UUID> {

    List<EmployeeContract> findByOrganizationIdAndEmployeeIdOrderByStartDateDesc(UUID organizationId, UUID employeeId);

    Optional<EmployeeContract> findByIdAndOrganizationIdAndEmployeeId(UUID id, UUID organizationId, UUID employeeId);

    Optional<EmployeeContract> findByOrganizationIdAndEmployeeIdAndStatus(
            UUID organizationId,
            UUID employeeId,
            ContractStatus status
    );
}
