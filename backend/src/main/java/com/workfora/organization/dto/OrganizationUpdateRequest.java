package com.workfora.organization.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalTime;
import java.util.List;

public record OrganizationUpdateRequest(
        @NotBlank @Size(max = 200) String name,
        @Size(max = 255) String legalName,
        @Size(max = 255)
        @Pattern(
                regexp = "^$|^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$",
                message = "Enter a valid company email"
        )
        String companyEmail,
        @Size(max = 100) String industry,
        @Size(max = 50) String companySize,
        @Size(max = 100) String country,
        @NotBlank @Size(max = 64) String timezone,
        @Size(max = 255) String website,
        @Size(max = 50) String phone,
        @NotBlank
        @Size(min = 3, max = 3)
        @Pattern(regexp = "^[A-Z]{3}$", message = "Currency must be a 3-letter ISO code")
        String defaultCurrency,
        @NotEmpty List<@NotBlank @Size(max = 10) String> workingDays,
        @NotNull LocalTime workStartTime,
        @NotNull LocalTime workEndTime
) {
}
