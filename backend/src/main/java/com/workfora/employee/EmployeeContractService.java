package com.workfora.employee;

import com.workfora.common.exception.BusinessException;
import com.workfora.common.exception.ResourceNotFoundException;
import com.workfora.employee.domain.ContractStatus;
import com.workfora.employee.domain.Employee;
import com.workfora.employee.domain.EmployeeContract;
import com.workfora.employee.dto.EmploymentDtos.ContractResponse;
import com.workfora.employee.dto.EmploymentDtos.ContractWriteRequest;
import com.workfora.employee.repository.EmployeeContractRepository;
import com.workfora.employee.repository.EmployeeRepository;
import com.workfora.security.SecurityUtils;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EmployeeContractService {

    private final EmployeeRepository employeeRepository;
    private final EmployeeContractRepository contractRepository;

    public EmployeeContractService(EmployeeRepository employeeRepository, EmployeeContractRepository contractRepository) {
        this.employeeRepository = employeeRepository;
        this.contractRepository = contractRepository;
    }

    @Transactional(readOnly = true)
    public List<ContractResponse> list(UUID employeeId) {
        UUID organizationId = requireEmployee(employeeId).getOrganizationId();
        return contractRepository.findByOrganizationIdAndEmployeeIdOrderByStartDateDesc(organizationId, employeeId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public ContractResponse create(UUID employeeId, ContractWriteRequest request) {
        Employee employee = requireEmployee(employeeId);
        validateDates(request);
        if (request.status() == ContractStatus.CURRENT) {
            endOtherCurrent(employee.getOrganizationId(), employeeId, null, request.startDate());
        }
        EmployeeContract contract = new EmployeeContract();
        contract.setOrganizationId(employee.getOrganizationId());
        contract.setEmployeeId(employeeId);
        apply(contract, request);
        return toResponse(contractRepository.save(contract));
    }

    @Transactional
    public ContractResponse update(UUID employeeId, UUID contractId, ContractWriteRequest request) {
        Employee employee = requireEmployee(employeeId);
        validateDates(request);
        EmployeeContract contract = contractRepository
                .findByIdAndOrganizationIdAndEmployeeId(contractId, employee.getOrganizationId(), employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employment contract not found"));
        if (request.status() == ContractStatus.CURRENT) {
            endOtherCurrent(employee.getOrganizationId(), employeeId, contractId, request.startDate());
        }
        apply(contract, request);
        return toResponse(contractRepository.save(contract));
    }

    private void endOtherCurrent(UUID organizationId, UUID employeeId, UUID exceptId, LocalDate newStart) {
        contractRepository.findByOrganizationIdAndEmployeeIdAndStatus(organizationId, employeeId, ContractStatus.CURRENT)
                .filter(existing -> exceptId == null || !exceptId.equals(existing.getId()))
                .ifPresent(existing -> {
                    existing.setStatus(ContractStatus.ENDED);
                    if (existing.getEndDate() == null) {
                        LocalDate end = newStart.minusDays(1);
                        existing.setEndDate(end.isBefore(existing.getStartDate()) ? existing.getStartDate() : end);
                    }
                    contractRepository.saveAndFlush(existing);
                });
    }

    static void validateDates(ContractWriteRequest request) {
        if (request.endDate() != null && request.endDate().isBefore(request.startDate())) {
            throw new BusinessException("Contract end date cannot be before the start date");
        }
        if (request.probationEndDate() != null && request.probationEndDate().isBefore(request.startDate())) {
            throw new BusinessException("Probation end date cannot be before the contract start date");
        }
        if (request.endDate() != null && request.probationEndDate() != null
                && request.probationEndDate().isAfter(request.endDate())) {
            throw new BusinessException("Probation end date cannot be after the contract end date");
        }
        if (request.terminationDate() != null && request.terminationDate().isBefore(request.startDate())) {
            throw new BusinessException("Termination date cannot be before the contract start date");
        }
        if (request.endDate() != null && request.terminationDate() != null
                && request.terminationDate().isAfter(request.endDate())) {
            throw new BusinessException("Termination date cannot be after the contract end date");
        }
    }

    private void apply(EmployeeContract contract, ContractWriteRequest request) {
        contract.setEmploymentType(request.employmentType().trim());
        contract.setContractType(request.contractType().trim());
        contract.setStartDate(request.startDate());
        contract.setEndDate(request.endDate());
        contract.setProbationEndDate(request.probationEndDate());
        contract.setWorkArrangement(request.workArrangement());
        contract.setWeeklyHours(request.weeklyHours());
        contract.setTerminationDate(request.terminationDate());
        contract.setTerminationReason(blankToNull(request.terminationReason()));
        contract.setStatus(request.status());
    }

    private Employee requireEmployee(UUID employeeId) {
        return employeeRepository.findByIdAndOrganizationId(employeeId, SecurityUtils.requireOrganizationId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
    }

    private ContractResponse toResponse(EmployeeContract contract) {
        return new ContractResponse(
                contract.getId(),
                contract.getEmployeeId(),
                contract.getEmploymentType(),
                contract.getContractType(),
                contract.getStartDate(),
                contract.getEndDate(),
                contract.getProbationEndDate(),
                contract.getWorkArrangement(),
                contract.getWeeklyHours(),
                contract.getTerminationDate(),
                contract.getTerminationReason(),
                contract.getStatus()
        );
    }

    private static String blankToNull(String value) {
        if (value == null || value.isBlank()) return null;
        return value.trim();
    }
}
