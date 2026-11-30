package com.workfora.leave.repository;

import com.workfora.leave.domain.Holiday;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HolidayRepository extends JpaRepository<Holiday, UUID> {
    Page<Holiday> findByOrganizationId(UUID organizationId, Pageable pageable);

    Optional<Holiday> findByIdAndOrganizationId(UUID id, UUID organizationId);

    boolean existsByOrganizationIdAndHolidayDate(UUID organizationId, LocalDate holidayDate);

    boolean existsByOrganizationIdAndHolidayDateAndIdNot(UUID organizationId, LocalDate holidayDate, UUID id);
}
