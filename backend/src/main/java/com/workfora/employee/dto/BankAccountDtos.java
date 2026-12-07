package com.workfora.employee.dto;

import com.workfora.employee.domain.BankVerificationStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;

public final class BankAccountDtos {

    private BankAccountDtos() {}

    public record BankAccountCreateRequest(
            @NotBlank @Size(max = 150) String bankName,
            @NotBlank @Size(max = 150) String accountHolder,
            @NotBlank @Size(max = 50) @Pattern(regexp = "^[A-Za-z0-9 ]+$", message = "Use letters and numbers only") String accountNumber,
            @NotBlank @Size(min = 3, max = 3) String currency,
            boolean primary
    ) {}

    public record BankAccountUpdateRequest(
            @NotBlank @Size(max = 150) String bankName,
            @NotBlank @Size(max = 150) String accountHolder,
            @Size(max = 50) @Pattern(regexp = "^$|^[A-Za-z0-9 ]+$", message = "Use letters and numbers only") String accountNumber,
            @NotBlank @Size(min = 3, max = 3) String currency,
            boolean primary
    ) {}

    public record BankAccountResponse(
            UUID id,
            UUID employeeId,
            String bankName,
            String accountHolder,
            String accountNumber,
            String currency,
            boolean primary,
            BankVerificationStatus verificationStatus,
            Instant verifiedAt,
            boolean archived
    ) {}
}
