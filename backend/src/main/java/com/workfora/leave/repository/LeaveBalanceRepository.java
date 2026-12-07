package com.workfora.leave.repository;

import com.workfora.leave.domain.LeaveBalance;
import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LeaveBalanceRepository extends JpaRepository<LeaveBalance, UUID> {

    List<LeaveBalance> findByEmployeeIdAndBalanceYear(UUID employeeId, int balanceYear);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT b FROM LeaveBalance b
            WHERE b.employeeId = :employeeId
              AND b.leaveTypeId = :leaveTypeId
              AND b.balanceYear = :balanceYear
            """)
    Optional<LeaveBalance> findForUpdate(
            @Param("employeeId") UUID employeeId,
            @Param("leaveTypeId") UUID leaveTypeId,
            @Param("balanceYear") int balanceYear
    );

    @Query("""
            SELECT b FROM LeaveBalance b
            JOIN Employee e ON e.id = b.employeeId
            WHERE e.organizationId = :organizationId
              AND b.employeeId IN :employeeIds
              AND b.balanceYear = :year
              AND (:hasEmployeeId = false OR b.employeeId = :employeeId)
              AND (:hasDepartmentId = false OR e.departmentId = :departmentId)
              AND (
                   :search = '' OR
                   LOWER(CONCAT(e.firstName, ' ', e.lastName)) LIKE LOWER(CONCAT('%', :search, '%')) OR
                   LOWER(e.employeeNumber) LIKE LOWER(CONCAT('%', :search, '%'))
              )
            """)
    Page<LeaveBalance> search(
            @Param("organizationId") UUID organizationId,
            @Param("employeeIds") List<UUID> employeeIds,
            @Param("year") int year,
            @Param("hasEmployeeId") boolean hasEmployeeId,
            @Param("employeeId") UUID employeeId,
            @Param("hasDepartmentId") boolean hasDepartmentId,
            @Param("departmentId") UUID departmentId,
            @Param("search") String search,
            Pageable pageable
    );

    @Query("""
            SELECT COALESCE(SUM(b.used), 0)
            FROM LeaveBalance b
            JOIN Employee e ON e.id = b.employeeId
            JOIN LeaveType t ON t.id = b.leaveTypeId
            WHERE e.organizationId = :organizationId
              AND b.employeeId IN :employeeIds
              AND b.balanceYear = :year
              AND t.maxDaysPerYear IS NOT NULL
            """)
    BigDecimal sumUsedForCappedTypes(
            @Param("organizationId") UUID organizationId,
            @Param("employeeIds") List<UUID> employeeIds,
            @Param("year") int year
    );

    @Query("""
            SELECT COALESCE(SUM(b.entitled), 0)
            FROM LeaveBalance b
            JOIN Employee e ON e.id = b.employeeId
            JOIN LeaveType t ON t.id = b.leaveTypeId
            WHERE e.organizationId = :organizationId
              AND b.employeeId IN :employeeIds
              AND b.balanceYear = :year
              AND t.maxDaysPerYear IS NOT NULL
            """)
    BigDecimal sumEntitledForCappedTypes(
            @Param("organizationId") UUID organizationId,
            @Param("employeeIds") List<UUID> employeeIds,
            @Param("year") int year
    );
}
