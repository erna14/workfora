package com.workfora.leave.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class LeaveDtos {
    private LeaveDtos() {}

    public record LeaveTypeResponse(UUID id, String code, String name, boolean paid, Integer maxDaysPerYear, String description) {}

    public record LeaveBalanceResponse(
            UUID id,
            UUID employeeId,
            String employeeName,
            UUID departmentId,
            String departmentName,
            UUID leaveTypeId,
            String leaveTypeCode,
            String leaveTypeName,
            boolean unlimited,
            int year,
            BigDecimal entitled,
            BigDecimal used,
            BigDecimal pending,
            BigDecimal available
    ) {}

    public record LeaveRequestResponse(
            UUID id,
            UUID employeeId,
            String employeeName,
            UUID departmentId,
            String departmentName,
            UUID leaveTypeId,
            String leaveTypeCode,
            String leaveTypeName,
            LocalDate startDate,
            LocalDate endDate,
            BigDecimal days,
            String status,
            String reason,
            UUID reviewedBy,
            Instant reviewedAt,
            String reviewNotes
    ) {}

    public record LeaveRequestCreate(
            @NotNull UUID leaveTypeId,
            @NotNull LocalDate startDate,
            @NotNull LocalDate endDate,
            @Size(max = 1000) String reason
    ) {}

    public record LeaveReviewRequest(@Size(max = 1000) String reviewNotes) {}

    public record LeaveSummaryResponse(
            long onLeaveNow,
            long pendingRequests,
            long approvedInPeriod,
            LocalDate periodStart,
            LocalDate periodEnd,
            Integer utilizationYear,
            BigDecimal utilizationPercent,
            List<LeaveRequestResponse> upcomingApproved
    ) {}

    public record HolidayRequest(
            @NotBlank String name,
            @NotNull LocalDate holidayDate,
            String description
    ) {}

    public record HolidayResponse(UUID id, String name, LocalDate holidayDate, String description) {}
}
