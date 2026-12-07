package com.workfora.audit.repository;

import com.workfora.audit.domain.AuditLog;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuditLogRepository extends JpaRepository<AuditLog, UUID> {

    @Query("""
            SELECT audit
            FROM AuditLog audit
            WHERE audit.organizationId = :organizationId
              AND (audit.entityType IS NULL OR audit.entityType NOT IN :excludedEntityTypes)
              AND (
                    audit.action IS NULL
                    OR (
                        audit.action NOT LIKE 'OBLIGATION_%'
                        AND audit.action NOT LIKE 'BANK_%'
                        AND audit.action NOT LIKE 'PAYROLL_%'
                        AND audit.action NOT LIKE 'PAYSLIP_%'
                        AND audit.action NOT LIKE 'SALARY_%'
                    )
                  )
            ORDER BY audit.createdAt DESC
            """)
    List<AuditLog> findRecentNonFinancialForOrganization(
            @Param("organizationId") UUID organizationId,
            @Param("excludedEntityTypes") Collection<String> excludedEntityTypes,
            Pageable pageable
    );
}
