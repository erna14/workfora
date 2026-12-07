package com.workfora.leave;

import com.workfora.common.exception.BusinessException;
import com.workfora.common.exception.ResourceNotFoundException;
import com.workfora.employee.domain.Employee;
import com.workfora.employee.repository.EmployeeRepository;
import com.workfora.leave.domain.Holiday;
import com.workfora.leave.domain.LeaveBalance;
import com.workfora.leave.domain.LeaveRequest;
import com.workfora.leave.domain.LeaveType;
import com.workfora.leave.dto.LeaveDtos.*;
import com.workfora.leave.repository.HolidayRepository;
import com.workfora.leave.repository.LeaveBalanceRepository;
import com.workfora.leave.repository.LeaveRequestRepository;
import com.workfora.leave.repository.LeaveTypeRepository;
import com.workfora.organization.domain.Department;
import com.workfora.organization.repository.DepartmentRepository;
import com.workfora.security.SecurityUtils;
import com.workfora.security.UserPrincipal;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LeaveService {

    private static final UUID UNUSED_UUID = new UUID(0L, 0L);
    private static final LocalDate UNUSED_DATE = LocalDate.of(1970, 1, 1);

    private static final Set<String> ORG_WIDE_ROLES = Set.of(
            "ROLE_SUPER_ADMIN",
            "ROLE_HR_ADMIN",
            "ROLE_HR_OFFICER",
            "ROLE_ORG_ADMIN"
    );

    private final LeaveTypeRepository leaveTypeRepository;
    private final LeaveBalanceRepository leaveBalanceRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final HolidayRepository holidayRepository;
    private final EmployeeRepository employeeRepository;
    private final DepartmentRepository departmentRepository;

    public LeaveService(
            LeaveTypeRepository leaveTypeRepository,
            LeaveBalanceRepository leaveBalanceRepository,
            LeaveRequestRepository leaveRequestRepository,
            HolidayRepository holidayRepository,
            EmployeeRepository employeeRepository,
            DepartmentRepository departmentRepository
    ) {
        this.leaveTypeRepository = leaveTypeRepository;
        this.leaveBalanceRepository = leaveBalanceRepository;
        this.leaveRequestRepository = leaveRequestRepository;
        this.holidayRepository = holidayRepository;
        this.employeeRepository = employeeRepository;
        this.departmentRepository = departmentRepository;
    }

    @Transactional(readOnly = true)
    public List<LeaveTypeResponse> listTypes() {
        return leaveTypeRepository.findByOrganizationId(SecurityUtils.requireOrganizationId()).stream()
                .map(t -> new LeaveTypeResponse(t.getId(), t.getCode(), t.getName(), t.isPaid(), t.getMaxDaysPerYear(), t.getDescription()))
                .toList();
    }

    @Transactional(readOnly = true)
    public Page<LeaveBalanceResponse> balances(
            UUID employeeId,
            UUID departmentId,
            Integer year,
            String search,
            Pageable pageable
    ) {
        AccessScope scope = resolveAccessScope();
        if (employeeId != null) {
            requireVisibleEmployee(employeeId, scope);
        }
        assertDepartmentFilter(departmentId, scope);
        List<UUID> allowed = allowedIds(scope);
        if (allowed.isEmpty()) {
            return Page.empty(pageable);
        }
        int balanceYear = year != null ? year : LocalDate.now().getYear();
        Page<LeaveBalance> page = leaveBalanceRepository.search(
                scope.organizationId(),
                allowed,
                balanceYear,
                employeeId != null,
                employeeId != null ? employeeId : UNUSED_UUID,
                departmentId != null,
                departmentId != null ? departmentId : UNUSED_UUID,
                normalizeSearch(search),
                pageable
        );
        return new PageImpl<>(toBalances(page.getContent()), page.getPageable(), page.getTotalElements());
    }

    @Transactional(readOnly = true)
    public Page<LeaveRequestResponse> listRequests(
            UUID employeeId,
            UUID departmentId,
            UUID leaveTypeId,
            String status,
            LocalDate from,
            LocalDate to,
            String search,
            Pageable pageable
    ) {
        AccessScope scope = resolveAccessScope();
        if (employeeId != null) {
            requireVisibleEmployee(employeeId, scope);
        }
        assertDepartmentFilter(departmentId, scope);
        if (leaveTypeId != null) {
            leaveTypeRepository.findByIdAndOrganizationId(leaveTypeId, scope.organizationId())
                    .orElseThrow(() -> new ResourceNotFoundException("Leave type not found"));
        }
        if (from != null && to != null && to.isBefore(from)) {
            throw new BusinessException("End date must be on or after start date");
        }
        List<UUID> allowed = allowedIds(scope);
        if (allowed.isEmpty()) {
            return Page.empty(pageable);
        }
        String normalizedStatus = blankToNull(status);
        Page<LeaveRequest> page = leaveRequestRepository.search(
                scope.organizationId(),
                allowed,
                employeeId != null,
                employeeId != null ? employeeId : UNUSED_UUID,
                departmentId != null,
                departmentId != null ? departmentId : UNUSED_UUID,
                leaveTypeId != null,
                leaveTypeId != null ? leaveTypeId : UNUSED_UUID,
                normalizedStatus != null,
                normalizedStatus != null ? normalizedStatus : "",
                from != null,
                from != null ? from : UNUSED_DATE,
                to != null,
                to != null ? to : UNUSED_DATE,
                normalizeSearch(search),
                pageable
        );
        return new PageImpl<>(toRequests(page.getContent()), page.getPageable(), page.getTotalElements());
    }

    @Transactional(readOnly = true)
    public LeaveSummaryResponse summary(LocalDate from, LocalDate to) {
        AccessScope scope = resolveAccessScope();
        LocalDate today = LocalDate.now();
        LocalDate periodStart = from != null ? from : today.withDayOfMonth(1);
        LocalDate periodEnd = to != null ? to : periodStart.withDayOfMonth(periodStart.lengthOfMonth());
        if (periodEnd.isBefore(periodStart)) {
            throw new BusinessException("End date must be on or after start date");
        }
        List<UUID> allowed = allowedIds(scope);
        if (allowed.isEmpty()) {
            return new LeaveSummaryResponse(0, 0, 0, periodStart, periodEnd, periodStart.getYear(), null, List.of());
        }
        long onLeaveNow = leaveRequestRepository.countDistinctOnLeave(scope.organizationId(), allowed, today);
        long pending = leaveRequestRepository.countByStatusInScope(scope.organizationId(), allowed, "PENDING");
        long approved = leaveRequestRepository.countByStatusOverlappingPeriod(
                scope.organizationId(), allowed, "APPROVED", periodStart, periodEnd
        );
        BigDecimal used = leaveBalanceRepository.sumUsedForCappedTypes(scope.organizationId(), allowed, periodStart.getYear());
        BigDecimal entitled = leaveBalanceRepository.sumEntitledForCappedTypes(scope.organizationId(), allowed, periodStart.getYear());
        BigDecimal utilization = null;
        if (entitled != null && entitled.signum() > 0) {
            utilization = used.multiply(BigDecimal.valueOf(100)).divide(entitled, 1, RoundingMode.HALF_UP);
        }
        List<LeaveRequest> upcoming = leaveRequestRepository.findUpcomingApproved(
                scope.organizationId(), allowed, today, PageRequest.of(0, 8)
        );
        return new LeaveSummaryResponse(
                onLeaveNow,
                pending,
                approved,
                periodStart,
                periodEnd,
                periodStart.getYear(),
                utilization,
                toRequests(upcoming)
        );
    }

    @Transactional
    public LeaveRequestResponse createRequest(LeaveRequestCreate request) {
        AccessScope scope = resolveAccessScope();
        UUID employeeId = requireSelfEmployeeId();
        Employee employee = requireVisibleEmployee(employeeId, scope);
        LeaveType type = leaveTypeRepository.findByIdAndOrganizationId(request.leaveTypeId(), scope.organizationId())
                .orElseThrow(() -> new ResourceNotFoundException("Leave type not found"));
        validateRange(request.startDate(), request.endDate());
        BigDecimal days = inclusiveDays(request.startDate(), request.endDate());
        if (leaveRequestRepository.countOverlapping(employeeId, request.startDate(), request.endDate()) > 0) {
            throw new BusinessException("This request overlaps an existing pending or approved leave request");
        }

        LeaveBalance balance = leaveBalanceRepository
                .findForUpdate(employeeId, type.getId(), request.startDate().getYear())
                .orElseGet(() -> newBalance(employee, type, request.startDate().getYear()));
        assertWithinBalance(type, balance, days);

        LeaveRequest entity = new LeaveRequest();
        entity.setEmployeeId(employeeId);
        entity.setLeaveTypeId(type.getId());
        entity.setStartDate(request.startDate());
        entity.setEndDate(request.endDate());
        entity.setDays(days);
        entity.setStatus("PENDING");
        entity.setReason(blankToNull(request.reason()));
        LeaveRequest saved = leaveRequestRepository.save(entity);

        balance.setPending(balance.getPending().add(saved.getDays()));
        leaveBalanceRepository.save(balance);
        return toRequests(List.of(saved)).getFirst();
    }

    @Transactional
    public LeaveRequestResponse approve(UUID id, LeaveReviewRequest review) {
        return decide(id, "APPROVED", review);
    }

    @Transactional
    public LeaveRequestResponse reject(UUID id, LeaveReviewRequest review) {
        return decide(id, "REJECTED", review);
    }

    @Transactional
    public LeaveRequestResponse withdraw(UUID id) {
        AccessScope scope = resolveAccessScope();
        UUID self = requireSelfEmployeeId();
        LeaveRequest request = lockRequest(id, scope);
        if (!self.equals(request.getEmployeeId())) {
            throw new BusinessException("You can only withdraw your own leave request", HttpStatus.FORBIDDEN);
        }
        if (!"PENDING".equals(request.getStatus())) {
            throw new BusinessException("Only pending requests can be withdrawn");
        }
        request.setStatus("WITHDRAWN");
        releasePending(request);
        return toRequests(List.of(leaveRequestRepository.save(request))).getFirst();
    }

    @Transactional(readOnly = true)
    public Page<HolidayResponse> listHolidays(Pageable pageable) {
        return holidayRepository.findByOrganizationId(SecurityUtils.requireOrganizationId(), pageable)
                .map(this::toHoliday);
    }

    @Transactional
    public HolidayResponse createHoliday(HolidayRequest request) {
        UUID organizationId = SecurityUtils.requireOrganizationId();
        if (holidayRepository.existsByOrganizationIdAndHolidayDate(organizationId, request.holidayDate())) {
            throw new BusinessException("A holiday already exists on that date", HttpStatus.CONFLICT);
        }
        Holiday holiday = new Holiday();
        holiday.setOrganizationId(organizationId);
        holiday.setName(request.name().trim());
        holiday.setHolidayDate(request.holidayDate());
        holiday.setDescription(normalizeDescription(request.description()));
        return toHoliday(holidayRepository.save(holiday));
    }

    @Transactional
    public HolidayResponse updateHoliday(UUID id, HolidayRequest request) {
        UUID organizationId = SecurityUtils.requireOrganizationId();
        Holiday holiday = holidayRepository.findByIdAndOrganizationId(id, organizationId)
                .orElseThrow(() -> new ResourceNotFoundException("Holiday not found"));
        if (holidayRepository.existsByOrganizationIdAndHolidayDateAndIdNot(organizationId, request.holidayDate(), id)) {
            throw new BusinessException("A holiday already exists on that date", HttpStatus.CONFLICT);
        }
        holiday.setName(request.name().trim());
        holiday.setHolidayDate(request.holidayDate());
        holiday.setDescription(normalizeDescription(request.description()));
        return toHoliday(holidayRepository.save(holiday));
    }

    @Transactional
    public void deleteHoliday(UUID id) {
        UUID organizationId = SecurityUtils.requireOrganizationId();
        Holiday holiday = holidayRepository.findByIdAndOrganizationId(id, organizationId)
                .orElseThrow(() -> new ResourceNotFoundException("Holiday not found"));
        holidayRepository.delete(holiday);
    }

    private LeaveRequestResponse decide(UUID id, String status, LeaveReviewRequest review) {
        AccessScope scope = resolveAccessScope();
        LeaveRequest request = lockRequest(id, scope);
        if (!"PENDING".equals(request.getStatus())) {
            throw new BusinessException("Only pending requests can be reviewed");
        }
        UUID reviewer = SecurityUtils.currentUser().map(UserPrincipal::getEmployeeId).orElse(null);
        request.setStatus(status);
        request.setReviewedBy(reviewer);
        request.setReviewedAt(Instant.now());
        request.setReviewNotes(review != null ? blankToNull(review.reviewNotes()) : null);

        LeaveBalance balance = leaveBalanceRepository
                .findForUpdate(request.getEmployeeId(), request.getLeaveTypeId(), request.getStartDate().getYear())
                .orElseThrow(() -> new BusinessException("Leave balance not found"));
        balance.setPending(balance.getPending().subtract(request.getDays()).max(BigDecimal.ZERO));
        if ("APPROVED".equals(status)) {
            balance.setUsed(balance.getUsed().add(request.getDays()));
        }
        leaveBalanceRepository.save(balance);
        return toRequests(List.of(leaveRequestRepository.save(request))).getFirst();
    }

    private LeaveRequest lockRequest(UUID id, AccessScope scope) {
        LeaveRequest request = leaveRequestRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Leave request not found"));
        requireVisibleEmployee(request.getEmployeeId(), scope);
        return request;
    }

    private void releasePending(LeaveRequest request) {
        LeaveBalance balance = leaveBalanceRepository
                .findForUpdate(request.getEmployeeId(), request.getLeaveTypeId(), request.getStartDate().getYear())
                .orElseThrow(() -> new BusinessException("Leave balance not found"));
        balance.setPending(balance.getPending().subtract(request.getDays()).max(BigDecimal.ZERO));
        leaveBalanceRepository.save(balance);
    }

    private LeaveBalance newBalance(Employee employee, LeaveType type, int year) {
        LeaveBalance balance = new LeaveBalance();
        balance.setEmployeeId(employee.getId());
        balance.setLeaveTypeId(type.getId());
        balance.setBalanceYear(year);
        balance.setEntitled(type.getMaxDaysPerYear() != null ? BigDecimal.valueOf(type.getMaxDaysPerYear()) : BigDecimal.ZERO);
        return balance;
    }

    private void assertWithinBalance(LeaveType type, LeaveBalance balance, BigDecimal days) {
        if (type.getMaxDaysPerYear() == null) {
            return;
        }
        BigDecimal available = balance.getEntitled().subtract(balance.getUsed()).subtract(balance.getPending());
        if (available.compareTo(days) < 0) {
            throw new BusinessException("This request exceeds the available leave balance");
        }
    }

    private void validateRange(LocalDate start, LocalDate end) {
        if (end.isBefore(start)) {
            throw new BusinessException("End date must be on or after start date");
        }
        if (start.getYear() != end.getYear()) {
            throw new BusinessException("Leave requests must start and end in the same calendar year");
        }
    }

    private BigDecimal inclusiveDays(LocalDate start, LocalDate end) {
        return BigDecimal.valueOf(ChronoUnit.DAYS.between(start, end) + 1);
    }

    private AccessScope resolveAccessScope() {
        UserPrincipal user = SecurityUtils.currentUser()
                .orElseThrow(() -> new BusinessException("Unauthenticated", HttpStatus.UNAUTHORIZED));
        UUID organizationId = SecurityUtils.requireOrganizationId();
        Set<String> authorities = user.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .collect(Collectors.toSet());
        if (authorities.stream().anyMatch(ORG_WIDE_ROLES::contains)) {
            return new AccessScope(organizationId, null, null);
        }
        UUID self = user.getEmployeeId();
        if (self == null) {
            throw new BusinessException("Current user has no linked employee", HttpStatus.FORBIDDEN);
        }
        Employee employee = employeeRepository.findByIdAndOrganizationId(self, organizationId)
                .orElseThrow(() -> new BusinessException("Current user has no linked employee", HttpStatus.FORBIDDEN));
        if (authorities.contains("ROLE_DEPT_MANAGER") && employee.getDepartmentId() != null) {
            List<UUID> team = employeeRepository.findByDepartmentId(employee.getDepartmentId()).stream()
                    .filter(member -> organizationId.equals(member.getOrganizationId()))
                    .map(Employee::getId)
                    .collect(Collectors.toCollection(java.util.ArrayList::new));
            if (!team.contains(self)) {
                team.add(self);
            }
            return new AccessScope(organizationId, List.copyOf(team), employee.getDepartmentId());
        }
        return new AccessScope(organizationId, List.of(self), null);
    }

    private List<UUID> allowedIds(AccessScope scope) {
        if (scope.employeeIds() != null) {
            return scope.employeeIds();
        }
        return employeeRepository.findIdsByOrganizationId(scope.organizationId());
    }

    private Employee requireVisibleEmployee(UUID employeeId, AccessScope scope) {
        Employee employee = employeeRepository.findByIdAndOrganizationId(employeeId, scope.organizationId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        if (scope.employeeIds() != null && !scope.employeeIds().contains(employeeId)) {
            throw new BusinessException("Not authorized to view this leave information", HttpStatus.FORBIDDEN);
        }
        return employee;
    }

    private void assertDepartmentFilter(UUID departmentId, AccessScope scope) {
        if (departmentId == null) {
            return;
        }
        if (!departmentRepository.existsByIdAndOrganizationId(departmentId, scope.organizationId())) {
            throw new ResourceNotFoundException("Department not found");
        }
        if (scope.employeeIds() != null && (scope.departmentId() == null || !scope.departmentId().equals(departmentId))) {
            throw new BusinessException("Not authorized to view this department", HttpStatus.FORBIDDEN);
        }
    }

    private UUID requireSelfEmployeeId() {
        return SecurityUtils.currentUser()
                .map(UserPrincipal::getEmployeeId)
                .orElseThrow(() -> new BusinessException("Current user has no linked employee"));
    }

    private List<LeaveRequestResponse> toRequests(List<LeaveRequest> rows) {
        if (rows.isEmpty()) {
            return List.of();
        }
        Map<UUID, Employee> employees = mapEmployees(rows.stream().map(LeaveRequest::getEmployeeId).collect(Collectors.toSet()));
        Map<UUID, LeaveType> types = mapTypes(rows.stream().map(LeaveRequest::getLeaveTypeId).collect(Collectors.toSet()));
        Map<UUID, Department> departments = mapDepartments(employees.values());
        return rows.stream().map(row -> toRequest(row, employees, types, departments)).toList();
    }

    private LeaveRequestResponse toRequest(
            LeaveRequest row,
            Map<UUID, Employee> employees,
            Map<UUID, LeaveType> types,
            Map<UUID, Department> departments
    ) {
        Employee employee = employees.get(row.getEmployeeId());
        LeaveType type = types.get(row.getLeaveTypeId());
        Department department = employee != null && employee.getDepartmentId() != null
                ? departments.get(employee.getDepartmentId())
                : null;
        return new LeaveRequestResponse(
                row.getId(),
                row.getEmployeeId(),
                employee != null ? employee.getFirstName() + " " + employee.getLastName() : null,
                employee != null ? employee.getDepartmentId() : null,
                department != null ? department.getName() : null,
                row.getLeaveTypeId(),
                type != null ? type.getCode() : null,
                type != null ? type.getName() : null,
                row.getStartDate(),
                row.getEndDate(),
                row.getDays(),
                row.getStatus(),
                row.getReason(),
                row.getReviewedBy(),
                row.getReviewedAt(),
                row.getReviewNotes()
        );
    }

    private List<LeaveBalanceResponse> toBalances(List<LeaveBalance> rows) {
        if (rows.isEmpty()) {
            return List.of();
        }
        Map<UUID, Employee> employees = mapEmployees(rows.stream().map(LeaveBalance::getEmployeeId).collect(Collectors.toSet()));
        Map<UUID, LeaveType> types = mapTypes(rows.stream().map(LeaveBalance::getLeaveTypeId).collect(Collectors.toSet()));
        Map<UUID, Department> departments = mapDepartments(employees.values());
        return rows.stream().map(row -> {
            Employee employee = employees.get(row.getEmployeeId());
            LeaveType type = types.get(row.getLeaveTypeId());
            Department department = employee != null && employee.getDepartmentId() != null
                    ? departments.get(employee.getDepartmentId())
                    : null;
            boolean unlimited = type == null || type.getMaxDaysPerYear() == null;
            BigDecimal available = unlimited
                    ? null
                    : row.getEntitled().subtract(row.getUsed()).subtract(row.getPending());
            return new LeaveBalanceResponse(
                    row.getId(),
                    row.getEmployeeId(),
                    employee != null ? employee.getFirstName() + " " + employee.getLastName() : null,
                    employee != null ? employee.getDepartmentId() : null,
                    department != null ? department.getName() : null,
                    row.getLeaveTypeId(),
                    type != null ? type.getCode() : null,
                    type != null ? type.getName() : null,
                    unlimited,
                    row.getBalanceYear(),
                    row.getEntitled(),
                    row.getUsed(),
                    row.getPending(),
                    available
            );
        }).toList();
    }

    private Map<UUID, Employee> mapEmployees(Collection<UUID> ids) {
        Map<UUID, Employee> map = new HashMap<>();
        if (ids.isEmpty()) {
            return map;
        }
        employeeRepository.findAllById(ids).forEach(employee -> map.put(employee.getId(), employee));
        return map;
    }

    private Map<UUID, LeaveType> mapTypes(Collection<UUID> ids) {
        Map<UUID, LeaveType> map = new HashMap<>();
        if (ids.isEmpty()) {
            return map;
        }
        leaveTypeRepository.findAllById(ids).forEach(type -> map.put(type.getId(), type));
        return map;
    }

    private Map<UUID, Department> mapDepartments(Collection<Employee> employees) {
        Set<UUID> ids = employees.stream()
                .map(Employee::getDepartmentId)
                .filter(id -> id != null)
                .collect(Collectors.toSet());
        Map<UUID, Department> map = new HashMap<>();
        if (ids.isEmpty()) {
            return map;
        }
        departmentRepository.findAllById(ids).forEach(department -> map.put(department.getId(), department));
        return map;
    }

    private String normalizeSearch(String search) {
        return search == null ? "" : search.trim();
    }

    private String blankToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private String normalizeDescription(String description) {
        return blankToNull(description);
    }

    private HolidayResponse toHoliday(Holiday holiday) {
        return new HolidayResponse(holiday.getId(), holiday.getName(), holiday.getHolidayDate(), holiday.getDescription());
    }

    private record AccessScope(UUID organizationId, List<UUID> employeeIds, UUID departmentId) {}
}
