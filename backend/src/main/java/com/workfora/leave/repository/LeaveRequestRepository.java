package com.workfora.leave.repository;

import com.workfora.leave.domain.LeaveRequest;
import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LeaveRequestRepository extends JpaRepository<LeaveRequest, UUID> {

    Page<LeaveRequest> findByEmployeeId(UUID employeeId, Pageable pageable);

    Page<LeaveRequest> findByStatus(String status, Pageable pageable);

    long countByStatus(String status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT lr FROM LeaveRequest lr WHERE lr.id = :id")
    Optional<LeaveRequest> findByIdForUpdate(@Param("id") UUID id);

    @Query("""
            SELECT lr FROM LeaveRequest lr
            JOIN Employee e ON e.id = lr.employeeId
            WHERE e.organizationId = :organizationId
              AND lr.employeeId IN :employeeIds
              AND (:hasEmployeeId = false OR lr.employeeId = :employeeId)
              AND (:hasDepartmentId = false OR e.departmentId = :departmentId)
              AND (:hasLeaveTypeId = false OR lr.leaveTypeId = :leaveTypeId)
              AND (:hasStatus = false OR lr.status = :status)
              AND (:hasFromDate = false OR lr.endDate >= :fromDate)
              AND (:hasToDate = false OR lr.startDate <= :toDate)
              AND (
                   :search = '' OR
                   LOWER(CONCAT(e.firstName, ' ', e.lastName)) LIKE LOWER(CONCAT('%', :search, '%')) OR
                   LOWER(e.employeeNumber) LIKE LOWER(CONCAT('%', :search, '%'))
              )
            """)
    Page<LeaveRequest> search(
            @Param("organizationId") UUID organizationId,
            @Param("employeeIds") List<UUID> employeeIds,
            @Param("hasEmployeeId") boolean hasEmployeeId,
            @Param("employeeId") UUID employeeId,
            @Param("hasDepartmentId") boolean hasDepartmentId,
            @Param("departmentId") UUID departmentId,
            @Param("hasLeaveTypeId") boolean hasLeaveTypeId,
            @Param("leaveTypeId") UUID leaveTypeId,
            @Param("hasStatus") boolean hasStatus,
            @Param("status") String status,
            @Param("hasFromDate") boolean hasFromDate,
            @Param("fromDate") LocalDate fromDate,
            @Param("hasToDate") boolean hasToDate,
            @Param("toDate") LocalDate toDate,
            @Param("search") String search,
            Pageable pageable
    );

    @Query("""
            SELECT COUNT(lr) FROM LeaveRequest lr
            WHERE lr.employeeId = :employeeId
              AND lr.status IN ('PENDING', 'APPROVED')
              AND lr.startDate <= :endDate
              AND lr.endDate >= :startDate
            """)
    long countOverlapping(
            @Param("employeeId") UUID employeeId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    @Query("""
            SELECT COUNT(DISTINCT lr.employeeId)
            FROM LeaveRequest lr
            JOIN Employee e ON e.id = lr.employeeId
            WHERE e.organizationId = :organizationId
              AND lr.employeeId IN :employeeIds
              AND lr.status = 'APPROVED'
              AND lr.startDate <= :day
              AND lr.endDate >= :day
            """)
    long countDistinctOnLeave(
            @Param("organizationId") UUID organizationId,
            @Param("employeeIds") List<UUID> employeeIds,
            @Param("day") LocalDate day
    );

    @Query("""
            SELECT lr FROM LeaveRequest lr
            JOIN Employee e ON e.id = lr.employeeId
            WHERE e.organizationId = :organizationId
              AND lr.employeeId IN :employeeIds
              AND lr.status = 'APPROVED'
              AND lr.endDate >= :today
            ORDER BY lr.startDate ASC
            """)
    List<LeaveRequest> findUpcomingApproved(
            @Param("organizationId") UUID organizationId,
            @Param("employeeIds") List<UUID> employeeIds,
            @Param("today") LocalDate today,
            Pageable pageable
    );

    @Query("""
            SELECT COUNT(lr)
            FROM LeaveRequest lr
            JOIN Employee e ON e.id = lr.employeeId
            WHERE e.organizationId = :organizationId
              AND lr.employeeId IN :employeeIds
              AND lr.status = :status
            """)
    long countByStatusInScope(
            @Param("organizationId") UUID organizationId,
            @Param("employeeIds") List<UUID> employeeIds,
            @Param("status") String status
    );

    @Query("""
            SELECT COUNT(lr)
            FROM LeaveRequest lr
            JOIN Employee e ON e.id = lr.employeeId
            WHERE e.organizationId = :organizationId
              AND lr.employeeId IN :employeeIds
              AND lr.status = :status
              AND lr.endDate >= :fromDate
              AND lr.startDate <= :toDate
            """)
    long countByStatusOverlappingPeriod(
            @Param("organizationId") UUID organizationId,
            @Param("employeeIds") List<UUID> employeeIds,
            @Param("status") String status,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate
    );

    @Query("""
            SELECT COUNT(lr)
            FROM LeaveRequest lr
            JOIN Employee e ON e.id = lr.employeeId
            WHERE e.organizationId = :organizationId
              AND lr.status = :status
            """)
    long countByOrganizationIdAndStatus(
            @Param("organizationId") UUID organizationId,
            @Param("status") String status
    );

    @Query("""
            SELECT COUNT(DISTINCT lr.employeeId) FROM LeaveRequest lr
            WHERE lr.status = 'APPROVED'
              AND lr.startDate <= :today
              AND lr.endDate >= :today
            """)
    long countEmployeesOnLeave(@Param("today") LocalDate today);

    @Query("""
            SELECT COUNT(DISTINCT lr.employeeId)
            FROM LeaveRequest lr
            JOIN Employee e ON e.id = lr.employeeId
            WHERE e.organizationId = :organizationId
              AND lr.status = 'APPROVED'
              AND lr.startDate <= :today
              AND lr.endDate >= :today
            """)
    long countEmployeesOnLeaveForOrganization(
            @Param("organizationId") UUID organizationId,
            @Param("today") LocalDate today
    );
}
