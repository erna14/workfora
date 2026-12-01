package com.workfora.organization;

import com.workfora.common.exception.BusinessException;
import com.workfora.organization.domain.Organization;
import com.workfora.organization.dto.OrganizationResponse;
import com.workfora.organization.dto.OrganizationUpdateRequest;
import com.workfora.organization.repository.OrganizationRepository;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrganizationService {

    private final OrganizationRepository organizationRepository;
    private final OrganizationAccess organizationAccess;

    public OrganizationService(
            OrganizationRepository organizationRepository,
            OrganizationAccess organizationAccess
    ) {
        this.organizationRepository = organizationRepository;
        this.organizationAccess = organizationAccess;
    }

    @Transactional(readOnly = true)
    public OrganizationResponse getCurrent(UUID requestedOrganizationId) {
        UUID organizationId = organizationAccess.require(requestedOrganizationId);
        return toResponse(requireOrganization(organizationId));
    }

    @Transactional
    public OrganizationResponse updateCurrent(UUID requestedOrganizationId, OrganizationUpdateRequest request) {
        UUID organizationId = organizationAccess.require(requestedOrganizationId);
        Organization organization = requireOrganization(organizationId);

        organization.setName(request.name().trim());
        organization.setLegalName(blankToNull(request.legalName()));
        organization.setCompanyEmail(normalizeEmail(request.companyEmail()));
        organization.setIndustry(blankToNull(request.industry()));
        organization.setCompanySize(blankToNull(request.companySize()));
        organization.setCountry(blankToNull(request.country()));
        organization.setTimezone(request.timezone().trim());
        organization.setWebsite(blankToNull(request.website()));
        organization.setPhone(blankToNull(request.phone()));
        organization.setDefaultCurrency(request.defaultCurrency().trim().toUpperCase(Locale.ROOT));
        organization.setWorkingDays(normalizeWorkingDays(request.workingDays()));
        organization.setWorkStartTime(request.workStartTime());
        organization.setWorkEndTime(request.workEndTime());

        if (organization.getWorkEndTime().isBefore(organization.getWorkStartTime())
                || organization.getWorkEndTime().equals(organization.getWorkStartTime())) {
            throw new BusinessException("Work end time must be after work start time");
        }

        return toResponse(organizationRepository.save(organization));
    }

    private Organization requireOrganization(UUID organizationId) {
        return organizationRepository.findById(organizationId)
                .orElseThrow(() -> new BusinessException("Organization not found", HttpStatus.NOT_FOUND));
    }

    private static OrganizationResponse toResponse(Organization organization) {
        return new OrganizationResponse(
                organization.getId(),
                organization.getName(),
                organization.getLegalName(),
                organization.getSlug(),
                organization.getCompanyEmail(),
                organization.getIndustry(),
                organization.getCompanySize(),
                organization.getCountry(),
                organization.getTimezone(),
                organization.getWebsite(),
                organization.getPhone(),
                organization.getDefaultCurrency(),
                parseWorkingDays(organization.getWorkingDays()),
                organization.getWorkStartTime(),
                organization.getWorkEndTime(),
                organization.getCreatedAt(),
                organization.getUpdatedAt()
        );
    }

    private static List<String> parseWorkingDays(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        return Arrays.stream(raw.split(","))
                .map(String::trim)
                .filter(day -> !day.isEmpty())
                .map(day -> day.toUpperCase(Locale.ROOT))
                .toList();
    }

    private static String normalizeWorkingDays(List<String> days) {
        return days.stream()
                .map(String::trim)
                .filter(day -> !day.isEmpty())
                .map(day -> day.toUpperCase(Locale.ROOT))
                .distinct()
                .reduce((left, right) -> left + "," + right)
                .orElseThrow(() -> new BusinessException("Select at least one working day"));
    }

    private static String normalizeEmail(String email) {
        if (email == null || email.isBlank()) {
            return null;
        }
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private static String blankToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
