package com.workfora.employee.repository;

import com.workfora.employee.domain.EmployeeBankAccount;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmployeeBankAccountRepository extends JpaRepository<EmployeeBankAccount, UUID> {

    List<EmployeeBankAccount> findByOrganizationIdAndEmployeeIdOrderByArchivedAscPrimaryAccountDescBankNameAsc(
            UUID organizationId,
            UUID employeeId
    );

    Optional<EmployeeBankAccount> findByIdAndOrganizationIdAndEmployeeId(UUID id, UUID organizationId, UUID employeeId);

    List<EmployeeBankAccount> findByOrganizationIdAndEmployeeIdAndPrimaryAccountTrueAndArchivedFalse(
            UUID organizationId,
            UUID employeeId
    );
}
