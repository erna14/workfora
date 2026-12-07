package com.workfora.employee;

import com.workfora.common.response.ApiResponse;
import com.workfora.employee.dto.EmploymentDtos.AddressResponse;
import com.workfora.employee.dto.EmploymentDtos.AddressWriteRequest;
import com.workfora.employee.dto.EmploymentDtos.ContractResponse;
import com.workfora.employee.dto.EmploymentDtos.ContractWriteRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/employees/{employeeId}")
public class EmployeeEmploymentController {

    private final EmployeeContractService contractService;
    private final EmployeeAddressService addressService;

    public EmployeeEmploymentController(EmployeeContractService contractService, EmployeeAddressService addressService) {
        this.contractService = contractService;
        this.addressService = addressService;
    }

    @GetMapping("/contracts")
    @PreAuthorize("hasAuthority('employee:read')")
    public ApiResponse<List<ContractResponse>> contracts(@PathVariable UUID employeeId) {
        return ApiResponse.of(contractService.list(employeeId));
    }

    @PostMapping("/contracts")
    @PreAuthorize("hasAuthority('employee:write')")
    public ApiResponse<ContractResponse> createContract(
            @PathVariable UUID employeeId,
            @Valid @RequestBody ContractWriteRequest request
    ) {
        return ApiResponse.of(contractService.create(employeeId, request));
    }

    @PatchMapping("/contracts/{contractId}")
    @PreAuthorize("hasAuthority('employee:write')")
    public ApiResponse<ContractResponse> updateContract(
            @PathVariable UUID employeeId,
            @PathVariable UUID contractId,
            @Valid @RequestBody ContractWriteRequest request
    ) {
        return ApiResponse.of(contractService.update(employeeId, contractId, request));
    }

    @GetMapping("/addresses")
    @PreAuthorize("hasAuthority('employee:read')")
    public ApiResponse<List<AddressResponse>> addresses(@PathVariable UUID employeeId) {
        return ApiResponse.of(addressService.list(employeeId));
    }

    @PostMapping("/addresses")
    @PreAuthorize("hasAuthority('employee:write')")
    public ApiResponse<AddressResponse> createAddress(
            @PathVariable UUID employeeId,
            @Valid @RequestBody AddressWriteRequest request
    ) {
        return ApiResponse.of(addressService.create(employeeId, request));
    }

    @PatchMapping("/addresses/{addressId}")
    @PreAuthorize("hasAuthority('employee:write')")
    public ApiResponse<AddressResponse> updateAddress(
            @PathVariable UUID employeeId,
            @PathVariable UUID addressId,
            @Valid @RequestBody AddressWriteRequest request
    ) {
        return ApiResponse.of(addressService.update(employeeId, addressId, request));
    }
}
