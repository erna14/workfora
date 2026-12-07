package com.workfora.employee.dto;

import com.workfora.employee.domain.ContractStatus;
import com.workfora.employee.domain.WorkArrangement;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public final class EmploymentDtos {

    private EmploymentDtos() {}

    public record ContractWriteRequest(
            @NotBlank @Size(max = 50) String employmentType,
            @NotBlank @Size(max = 50) String contractType,
            @NotNull LocalDate startDate,
            LocalDate endDate,
            LocalDate probationEndDate,
            @NotNull WorkArrangement workArrangement,
            @DecimalMin(value = "0.01") @DecimalMax(value = "168") BigDecimal weeklyHours,
            LocalDate terminationDate,
            @Size(max = 500) String terminationReason,
            @NotNull ContractStatus status
    ) {}

    public record ContractResponse(
            UUID id,
            UUID employeeId,
            String employmentType,
            String contractType,
            LocalDate startDate,
            LocalDate endDate,
            LocalDate probationEndDate,
            WorkArrangement workArrangement,
            BigDecimal weeklyHours,
            LocalDate terminationDate,
            String terminationReason,
            ContractStatus status
    ) {}

    public record AddressWriteRequest(
            @NotBlank @Size(max = 255) String line1,
            @Size(max = 255) String line2,
            @Size(max = 100) String city,
            @Size(max = 100) String region,
            @Size(max = 20) String postalCode,
            @NotBlank @Size(max = 100) String country,
            boolean primary
    ) {}

    public record AddressResponse(
            UUID id,
            UUID employeeId,
            String line1,
            String line2,
            String city,
            String region,
            String postalCode,
            String country,
            boolean primary
    ) {}
}
