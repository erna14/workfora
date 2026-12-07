package com.workfora.leave;

import com.workfora.common.response.ApiResponse;
import com.workfora.common.response.PageResponse;
import com.workfora.leave.dto.LeaveDtos.*;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/leave")
public class LeaveController {

    private final LeaveService leaveService;

    public LeaveController(LeaveService leaveService) {
        this.leaveService = leaveService;
    }

    @GetMapping("/types")
    @PreAuthorize("hasAuthority('leave:read')")
    public ApiResponse<List<LeaveTypeResponse>> types() {
        return ApiResponse.of(leaveService.listTypes());
    }

    @GetMapping("/balances")
    @PreAuthorize("hasAuthority('leave:read')")
    public PageResponse<LeaveBalanceResponse> balances(
            @RequestParam(required = false) UUID employeeId,
            @RequestParam(required = false) UUID departmentId,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "employeeId") Pageable pageable
    ) {
        return PageResponse.from(leaveService.balances(employeeId, departmentId, year, search, pageable));
    }

    @GetMapping("/summary")
    @PreAuthorize("hasAuthority('leave:read')")
    public ApiResponse<LeaveSummaryResponse> summary(
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to
    ) {
        return ApiResponse.of(leaveService.summary(from, to));
    }

    @GetMapping("/requests")
    @PreAuthorize("hasAuthority('leave:read')")
    public PageResponse<LeaveRequestResponse> requests(
            @RequestParam(required = false) UUID employeeId,
            @RequestParam(required = false) UUID departmentId,
            @RequestParam(required = false) UUID leaveTypeId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "startDate", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return PageResponse.from(leaveService.listRequests(
                employeeId, departmentId, leaveTypeId, status, from, to, search, pageable
        ));
    }

    @PostMapping("/requests")
    @PreAuthorize("hasAuthority('leave:write')")
    public ApiResponse<LeaveRequestResponse> create(@Valid @RequestBody LeaveRequestCreate request) {
        return ApiResponse.of(leaveService.createRequest(request));
    }

    @PostMapping("/requests/{id}/approve")
    @PreAuthorize("hasAuthority('leave:approve')")
    public ApiResponse<LeaveRequestResponse> approve(@PathVariable UUID id, @RequestBody(required = false) LeaveReviewRequest review) {
        return ApiResponse.of(leaveService.approve(id, review));
    }

    @PostMapping("/requests/{id}/reject")
    @PreAuthorize("hasAuthority('leave:approve')")
    public ApiResponse<LeaveRequestResponse> reject(@PathVariable UUID id, @RequestBody(required = false) LeaveReviewRequest review) {
        return ApiResponse.of(leaveService.reject(id, review));
    }

    @PostMapping("/requests/{id}/withdraw")
    @PreAuthorize("hasAuthority('leave:write')")
    public ApiResponse<LeaveRequestResponse> withdraw(@PathVariable UUID id) {
        return ApiResponse.of(leaveService.withdraw(id));
    }

    @GetMapping("/holidays")
    @PreAuthorize("hasAuthority('leave:read')")
    public PageResponse<HolidayResponse> holidays(@PageableDefault(size = 50) Pageable pageable) {
        return PageResponse.from(leaveService.listHolidays(pageable));
    }

    @PostMapping("/holidays")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'HR_ADMIN', 'ORG_ADMIN')")
    public ApiResponse<HolidayResponse> createHoliday(@Valid @RequestBody HolidayRequest request) {
        return ApiResponse.of(leaveService.createHoliday(request));
    }

    @PutMapping("/holidays/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'HR_ADMIN', 'ORG_ADMIN')")
    public ApiResponse<HolidayResponse> updateHoliday(
            @PathVariable UUID id,
            @Valid @RequestBody HolidayRequest request
    ) {
        return ApiResponse.of(leaveService.updateHoliday(id, request));
    }

    @DeleteMapping("/holidays/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'HR_ADMIN', 'ORG_ADMIN')")
    public void deleteHoliday(@PathVariable UUID id) {
        leaveService.deleteHoliday(id);
    }
}
