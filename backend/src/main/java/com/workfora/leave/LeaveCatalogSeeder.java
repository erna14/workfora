package com.workfora.leave;

import com.workfora.leave.domain.LeaveType;
import com.workfora.leave.repository.LeaveTypeRepository;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LeaveCatalogSeeder {

    private final LeaveTypeRepository leaveTypeRepository;

    public LeaveCatalogSeeder(LeaveTypeRepository leaveTypeRepository) {
        this.leaveTypeRepository = leaveTypeRepository;
    }

    @Transactional
    public void seedDefaults(UUID organizationId) {
        seed(organizationId, "ANNUAL", "Annual Leave", true, 20, "Paid annual leave");
        seed(organizationId, "SICK", "Sick Leave", true, 10, "Paid sick leave");
        seed(organizationId, "UNPAID", "Unpaid Leave", false, null, "Unpaid leave");
    }

    private void seed(
            UUID organizationId,
            String code,
            String name,
            boolean paid,
            Integer maxDaysPerYear,
            String description
    ) {
        if (leaveTypeRepository.existsByOrganizationIdAndCode(organizationId, code)) {
            return;
        }
        LeaveType type = new LeaveType();
        type.setOrganizationId(organizationId);
        type.setCode(code);
        type.setName(name);
        type.setPaid(paid);
        type.setMaxDaysPerYear(maxDaysPerYear);
        type.setDescription(description);
        leaveTypeRepository.save(type);
    }
}
