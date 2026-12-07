package com.workfora.employee.dto;

import com.workfora.employee.domain.ObligationPaymentSource;
import com.workfora.employee.domain.ObligationPaymentStatus;
import com.workfora.employee.domain.ObligationStatus;
import com.workfora.employee.domain.ObligationType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class ObligationDtos {

    private ObligationDtos() {}

    public record ObligationCreateRequest(
            @NotNull ObligationType obligationType,
            @NotBlank @Size(max = 150) String name,
            @Size(max = 1000) String notes,
            @NotNull @DecimalMin(value = "0.01") @Digits(integer = 10, fraction = 2) BigDecimal originalAmount,
            @NotBlank @Size(min = 3, max = 3) String currency,
            @NotNull @DecimalMin(value = "0.01") @Digits(integer = 10, fraction = 2) BigDecimal monthlyDeductionAmount,
            @Min(0) @Max(9999) Integer deductionPriority,
            @NotNull LocalDate startDate,
            LocalDate endDate
    ) {}

    public record ObligationUpdateRequest(
            ObligationType obligationType,
            @NotBlank @Size(max = 150) String name,
            @Size(max = 1000) String notes,
            @DecimalMin(value = "0.01") @Digits(integer = 10, fraction = 2) BigDecimal originalAmount,
            @Size(min = 3, max = 3) String currency,
            @NotNull @DecimalMin(value = "0.01") @Digits(integer = 10, fraction = 2) BigDecimal monthlyDeductionAmount,
            @NotNull @Min(0) @Max(9999) Integer deductionPriority,
            @NotNull LocalDate startDate,
            LocalDate endDate
    ) {}

    public record CancelObligationRequest(
            @Size(max = 1000) String reason
    ) {}

    public record ManualPaymentRequest(
            @NotNull @DecimalMin(value = "0.01") @Digits(integer = 10, fraction = 2) BigDecimal amount,
            @NotNull LocalDate paymentDate
    ) {}

    public record ObligationResponse(
            UUID id,
            UUID employeeId,
            ObligationType obligationType,
            String name,
            String notes,
            BigDecimal originalAmount,
            BigDecimal remainingBalance,
            String currency,
            BigDecimal monthlyDeductionAmount,
            int deductionPriority,
            LocalDate startDate,
            LocalDate endDate,
            ObligationStatus status,
            boolean hasPayments,
            Instant cancelledAt,
            String cancellationReason
    ) {}

    public record ObligationPaymentResponse(
            UUID id,
            BigDecimal amount,
            String currency,
            LocalDate paymentDate,
            ObligationPaymentSource source,
            ObligationPaymentStatus status
    ) {}

    public record ObligationPaymentHistoryResponse(
            UUID obligationId,
            BigDecimal remainingBalance,
            String currency,
            ObligationStatus status,
            List<ObligationPaymentResponse> payments
    ) {}
}
