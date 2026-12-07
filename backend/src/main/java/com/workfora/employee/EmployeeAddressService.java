package com.workfora.employee;

import com.workfora.common.exception.ResourceNotFoundException;
import com.workfora.employee.domain.Employee;
import com.workfora.employee.domain.EmployeeAddress;
import com.workfora.employee.dto.EmploymentDtos.AddressResponse;
import com.workfora.employee.dto.EmploymentDtos.AddressWriteRequest;
import com.workfora.employee.repository.EmployeeAddressRepository;
import com.workfora.employee.repository.EmployeeRepository;
import com.workfora.security.SecurityUtils;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EmployeeAddressService {

    private final EmployeeRepository employeeRepository;
    private final EmployeeAddressRepository addressRepository;

    public EmployeeAddressService(EmployeeRepository employeeRepository, EmployeeAddressRepository addressRepository) {
        this.employeeRepository = employeeRepository;
        this.addressRepository = addressRepository;
    }

    @Transactional(readOnly = true)
    public List<AddressResponse> list(UUID employeeId) {
        UUID organizationId = requireEmployee(employeeId).getOrganizationId();
        return addressRepository.findByOrganizationIdAndEmployeeIdOrderByPrimaryAddressDesc(organizationId, employeeId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public AddressResponse create(UUID employeeId, AddressWriteRequest request) {
        Employee employee = requireEmployee(employeeId);
        if (request.primary()) {
            clearPrimary(employee.getOrganizationId(), employeeId, null);
        }
        EmployeeAddress address = new EmployeeAddress();
        address.setOrganizationId(employee.getOrganizationId());
        address.setEmployeeId(employeeId);
        apply(address, request);
        return toResponse(addressRepository.save(address));
    }

    @Transactional
    public AddressResponse update(UUID employeeId, UUID addressId, AddressWriteRequest request) {
        Employee employee = requireEmployee(employeeId);
        EmployeeAddress address = addressRepository
                .findByIdAndOrganizationIdAndEmployeeId(addressId, employee.getOrganizationId(), employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee address not found"));
        if (request.primary()) {
            clearPrimary(employee.getOrganizationId(), employeeId, addressId);
        }
        apply(address, request);
        return toResponse(addressRepository.save(address));
    }

    private void clearPrimary(UUID organizationId, UUID employeeId, UUID exceptId) {
        addressRepository.findByOrganizationIdAndEmployeeIdAndPrimaryAddressTrue(organizationId, employeeId)
                .filter(existing -> exceptId == null || !exceptId.equals(existing.getId()))
                .ifPresent(existing -> {
                    existing.setPrimaryAddress(false);
                    addressRepository.saveAndFlush(existing);
                });
    }

    private void apply(EmployeeAddress address, AddressWriteRequest request) {
        address.setLine1(request.line1().trim());
        address.setLine2(blankToNull(request.line2()));
        address.setCity(blankToNull(request.city()));
        address.setRegion(blankToNull(request.region()));
        address.setPostalCode(blankToNull(request.postalCode()));
        address.setCountry(request.country().trim());
        address.setPrimaryAddress(request.primary());
    }

    private Employee requireEmployee(UUID employeeId) {
        return employeeRepository.findByIdAndOrganizationId(employeeId, SecurityUtils.requireOrganizationId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
    }

    private AddressResponse toResponse(EmployeeAddress address) {
        return new AddressResponse(
                address.getId(),
                address.getEmployeeId(),
                address.getLine1(),
                address.getLine2(),
                address.getCity(),
                address.getRegion(),
                address.getPostalCode(),
                address.getCountry(),
                address.isPrimaryAddress()
        );
    }

    private static String blankToNull(String value) {
        if (value == null || value.isBlank()) return null;
        return value.trim();
    }
}
