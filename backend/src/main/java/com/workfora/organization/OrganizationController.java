package com.workfora.organization;

import com.workfora.common.response.ApiResponse;
import com.workfora.organization.dto.OrganizationResponse;
import com.workfora.organization.dto.OrganizationUpdateRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/organizations")
public class OrganizationController {

    private final OrganizationService service;

    public OrganizationController(OrganizationService service) {
        this.service = service;
    }

    @GetMapping("/current")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<OrganizationResponse> getCurrent(
            @RequestParam(required = false) UUID organizationId
    ) {
        return ApiResponse.of(service.getCurrent(organizationId));
    }

    @PutMapping("/current")
    @PreAuthorize("hasAuthority('org:configure')")
    public ApiResponse<OrganizationResponse> updateCurrent(
            @RequestParam(required = false) UUID organizationId,
            @Valid @RequestBody OrganizationUpdateRequest request
    ) {
        return ApiResponse.of(service.updateCurrent(organizationId, request));
    }
}
