package com.workfora.employee.repository;

import com.workfora.employee.domain.EmployeeObligationPayment;
import java.util.List;
import java.util.UUID;
import org.springframework.data.repository.Repository;

public interface EmployeeObligationPaymentRepository extends Repository<EmployeeObligationPayment, UUID> {

    EmployeeObligationPayment saveAndFlush(EmployeeObligationPayment payment);

    List<EmployeeObligationPayment> findByObligationIdAndOrganizationIdOrderByPaymentDateDescCreatedAtDesc(
            UUID obligationId,
            UUID organizationId
    );

    long countByObligationId(UUID obligationId);
}
