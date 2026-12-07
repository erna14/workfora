package com.workfora.employee;

import com.workfora.common.response.ApiResponse;
import com.workfora.employee.dto.ObligationDtos.CancelObligationRequest;
import com.workfora.employee.dto.ObligationDtos.ManualPaymentRequest;
import com.workfora.employee.dto.ObligationDtos.ObligationCreateRequest;
import com.workfora.employee.dto.ObligationDtos.ObligationPaymentHistoryResponse;
import com.workfora.employee.dto.ObligationDtos.ObligationResponse;
import com.workfora.employee.dto.ObligationDtos.ObligationUpdateRequest;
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
@RequestMapping("/api/v1/employees/{employeeId}/obligations")
public class EmployeeObligationController {

    private final EmployeeObligationService obligationService;

    public EmployeeObligationController(EmployeeObligationService obligationService) {
        this.obligationService = obligationService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('employee:obligation:read')")
    public ApiResponse<List<ObligationResponse>> list(@PathVariable UUID employeeId) {
        return ApiResponse.of(obligationService.list(employeeId));
    }

    @PostMapping
    @PreAuthorize("hasAuthority('employee:obligation:write')")
    public ApiResponse<ObligationResponse> create(
            @PathVariable UUID employeeId,
            @Valid @RequestBody ObligationCreateRequest request
    ) {
        return ApiResponse.of(obligationService.create(employeeId, request));
    }

    @PatchMapping("/{obligationId}")
    @PreAuthorize("hasAuthority('employee:obligation:write')")
    public ApiResponse<ObligationResponse> update(
            @PathVariable UUID employeeId,
            @PathVariable UUID obligationId,
            @Valid @RequestBody ObligationUpdateRequest request
    ) {
        return ApiResponse.of(obligationService.update(employeeId, obligationId, request));
    }

    @PostMapping("/{obligationId}/pause")
    @PreAuthorize("hasAuthority('employee:obligation:write')")
    public ApiResponse<ObligationResponse> pause(
            @PathVariable UUID employeeId,
            @PathVariable UUID obligationId
    ) {
        return ApiResponse.of(obligationService.pause(employeeId, obligationId));
    }

    @PostMapping("/{obligationId}/resume")
    @PreAuthorize("hasAuthority('employee:obligation:write')")
    public ApiResponse<ObligationResponse> resume(
            @PathVariable UUID employeeId,
            @PathVariable UUID obligationId
    ) {
        return ApiResponse.of(obligationService.resume(employeeId, obligationId));
    }

    @PostMapping("/{obligationId}/cancel")
    @PreAuthorize("hasAuthority('employee:obligation:write')")
    public ApiResponse<ObligationResponse> cancel(
            @PathVariable UUID employeeId,
            @PathVariable UUID obligationId,
            @Valid @RequestBody(required = false) CancelObligationRequest request
    ) {
        return ApiResponse.of(obligationService.cancel(employeeId, obligationId, request));
    }

    @GetMapping("/{obligationId}/payments")
    @PreAuthorize("hasAuthority('employee:obligation:read')")
    public ApiResponse<ObligationPaymentHistoryResponse> payments(
            @PathVariable UUID employeeId,
            @PathVariable UUID obligationId
    ) {
        return ApiResponse.of(obligationService.payments(employeeId, obligationId));
    }

    @PostMapping("/{obligationId}/payments")
    @PreAuthorize("hasAuthority('employee:obligation:write')")
    public ApiResponse<ObligationPaymentHistoryResponse> recordPayment(
            @PathVariable UUID employeeId,
            @PathVariable UUID obligationId,
            @Valid @RequestBody ManualPaymentRequest request
    ) {
        return ApiResponse.of(obligationService.recordPayment(employeeId, obligationId, request));
    }
}
