package com.workfora.dashboard;

import java.util.List;

/**
 * Financial audit events must never enter the generic dashboard Recent Activity feed.
 * Exclusion is by entity type and by action prefix so future payroll events stay out
 * even before a dedicated financial activity surface exists.
 */
public final class DashboardActivityFilter {

    public static final List<String> EXCLUDED_ENTITY_TYPES = List.of(
            "EmployeeObligation",
            "EmployeeBankAccount",
            "EmployeeSalary",
            "SalaryStructure",
            "SalaryComponent",
            "PayrollPeriod",
            "Payslip",
            "PayslipLine"
    );

    private DashboardActivityFilter() {
    }
}
