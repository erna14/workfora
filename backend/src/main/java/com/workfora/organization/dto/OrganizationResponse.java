package com.workfora.organization.dto;

import java.time.Instant;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public record OrganizationResponse(
        UUID id,
        String name,
        String legalName,
        String slug,
        String companyEmail,
        String industry,
        String companySize,
        String country,
        String timezone,
        String website,
        String phone,
        String defaultCurrency,
        List<String> workingDays,
        LocalTime workStartTime,
        LocalTime workEndTime,
        Instant createdAt,
        Instant updatedAt
) {
}
