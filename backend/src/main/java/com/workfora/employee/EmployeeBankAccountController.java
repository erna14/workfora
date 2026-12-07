package com.workfora.employee;

import com.workfora.common.response.ApiResponse;
import com.workfora.employee.dto.BankAccountDtos.BankAccountCreateRequest;
import com.workfora.employee.dto.BankAccountDtos.BankAccountResponse;
import com.workfora.employee.dto.BankAccountDtos.BankAccountUpdateRequest;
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
@RequestMapping("/api/v1/employees/{employeeId}/bank-accounts")
public class EmployeeBankAccountController {

    private final EmployeeBankAccountService bankAccountService;

    public EmployeeBankAccountController(EmployeeBankAccountService bankAccountService) {
        this.bankAccountService = bankAccountService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('employee:bank:read')")
    public ApiResponse<List<BankAccountResponse>> list(@PathVariable UUID employeeId) {
        return ApiResponse.of(bankAccountService.list(employeeId));
    }

    @PostMapping
    @PreAuthorize("hasAuthority('employee:bank:write')")
    public ApiResponse<BankAccountResponse> create(
            @PathVariable UUID employeeId,
            @Valid @RequestBody BankAccountCreateRequest request
    ) {
        return ApiResponse.of(bankAccountService.create(employeeId, request));
    }

    @PatchMapping("/{accountId}")
    @PreAuthorize("hasAuthority('employee:bank:write')")
    public ApiResponse<BankAccountResponse> update(
            @PathVariable UUID employeeId,
            @PathVariable UUID accountId,
            @Valid @RequestBody BankAccountUpdateRequest request
    ) {
        return ApiResponse.of(bankAccountService.update(employeeId, accountId, request));
    }

    @PostMapping("/{accountId}/primary")
    @PreAuthorize("hasAuthority('employee:bank:write')")
    public ApiResponse<BankAccountResponse> setPrimary(
            @PathVariable UUID employeeId,
            @PathVariable UUID accountId
    ) {
        return ApiResponse.of(bankAccountService.setPrimary(employeeId, accountId));
    }

    /** Records that an authorized user manually confirmed the details. Does not contact a bank. */
    @PostMapping("/{accountId}/verify")
    @PreAuthorize("hasAuthority('employee:bank:write')")
    public ApiResponse<BankAccountResponse> verify(
            @PathVariable UUID employeeId,
            @PathVariable UUID accountId
    ) {
        return ApiResponse.of(bankAccountService.verify(employeeId, accountId));
    }

    @PostMapping("/{accountId}/archive")
    @PreAuthorize("hasAuthority('employee:bank:write')")
    public ApiResponse<BankAccountResponse> archive(
            @PathVariable UUID employeeId,
            @PathVariable UUID accountId
    ) {
        return ApiResponse.of(bankAccountService.archive(employeeId, accountId));
    }
}
