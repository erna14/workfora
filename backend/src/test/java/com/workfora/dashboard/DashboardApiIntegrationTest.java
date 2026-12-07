package com.workfora.dashboard;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("local")
class DashboardApiIntegrationTest {

    private static final String ORG_ID = "11111111-1111-1111-1111-111111111111";
    private static final String HR_ADMIN_ROLE = "b0000000-0000-0000-0000-000000000002";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void recentActivityExcludesFinancialEventsForEveryDashboardRole() throws Exception {
        String marker = UUID.randomUUID().toString().substring(0, 8);
        String safeAction = "ATTENDANCE_CHECK_IN";
        String safeDetails = "Safe dashboard activity " + marker;

        insertAudit(ORG_ID, "OBLIGATION_PAYMENT_RECORDED", "EmployeeObligation",
                "Recorded manual payment of 100.00 EUR for Equipment loan");
        insertAudit(ORG_ID, "OBLIGATION_CREATED", "EmployeeObligation",
                "Created Equipment loan for 500.00 EUR");
        insertAudit(ORG_ID, "BANK_ACCOUNT_CREATED", "EmployeeBankAccount",
                "Created bank account ending 6789 at Sparkasse");
        insertAudit(ORG_ID, "BANK_ACCOUNT_VERIFIED", "EmployeeBankAccount",
                "Verified bank account ending 4444 at Demo Bank");
        insertAudit(ORG_ID, "PAYROLL_PERIOD_PROCESSED", "PayrollPeriod",
                "Processed payroll period with deductions");
        insertAudit(ORG_ID, safeAction, "AttendanceRecord", safeDetails);

        assertNoFinancialActivity(login("employee@workfora.com"), safeDetails);
        assertNoFinancialActivity(login("manager@workfora.com"), safeDetails);

        String hrAdminEmail = insertUser("hradmin", HR_ADMIN_ROLE);
        assertNoFinancialActivity(login(hrAdminEmail), safeDetails);
        assertNoFinancialActivity(login("admin@workfora.com"), safeDetails);
    }

    @Test
    void recentActivityStaysInsideTheCallerOrganization() throws Exception {
        String marker = UUID.randomUUID().toString().substring(0, 8);
        UUID otherOrgId = UUID.randomUUID();
        jdbcTemplate.update("""
                INSERT INTO organizations (
                    id, name, slug, timezone, default_currency, working_days, work_start_time, work_end_time,
                    created_at, updated_at
                ) VALUES (?, 'Dashboard Other Org', ?, 'UTC', 'USD', 'MON,TUE,WED,THU,FRI', '09:00', '17:00',
                          CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """, otherOrgId, "dash-" + otherOrgId.toString().substring(0, 8));

        String ownDetails = "Own-org attendance " + marker;
        String foreignDetails = "Foreign-org attendance " + marker;
        String foreignObligation = "Foreign obligation payment " + marker;

        insertAudit(ORG_ID, "ATTENDANCE_CHECK_IN", "AttendanceRecord", ownDetails);
        insertAudit(otherOrgId.toString(), "ATTENDANCE_CHECK_IN", "AttendanceRecord", foreignDetails);
        insertAudit(otherOrgId.toString(), "OBLIGATION_PAYMENT_RECORDED", "EmployeeObligation", foreignObligation);

        String employeeToken = login("employee@workfora.com");
        JsonNode activities = summaryActivities(employeeToken);
        Set<String> details = activityDetails(activities);
        Assertions.assertTrue(details.contains(ownDetails));
        Assertions.assertFalse(details.contains(foreignDetails));
        Assertions.assertFalse(details.contains(foreignObligation));
        Assertions.assertTrue(activities.findValuesAsText("action").stream()
                .noneMatch(action -> action.startsWith("OBLIGATION_") || action.startsWith("BANK_")));

        MvcResult bypassAttempt = mockMvc.perform(get("/api/v1/dashboard/summary")
                        .param("organizationId", otherOrgId.toString())
                        .header("X-Organization-Id", otherOrgId.toString())
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode bypassed = objectMapper.readTree(bypassAttempt.getResponse().getContentAsString())
                .path("data")
                .path("recentActivities");
        Set<String> bypassDetails = activityDetails(bypassed);
        Assertions.assertTrue(bypassDetails.contains(ownDetails));
        Assertions.assertFalse(bypassDetails.contains(foreignDetails));
        Assertions.assertFalse(bypassDetails.contains(foreignObligation));
    }

    @Test
    void summaryKeepsWorkingAndIgnoresLiveFinancialWrites() throws Exception {
        String adminToken = login("admin@workfora.com");
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String employeeId = createEmployee(adminToken, suffix);

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "obligationType": "LOAN",
                                  "name": "Dashboard Hidden Loan",
                                  "originalAmount": 250.00,
                                  "currency": "EUR",
                                  "monthlyDeductionAmount": 50.00,
                                  "startDate": "2026-01-01"
                                }
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/bank-accounts")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "bankName": "Hidden Bank",
                                  "accountHolder": "Dashboard Tester",
                                  "accountNumber": "DE89370400440532013000",
                                  "currency": "EUR",
                                  "primary": true
                                }
                                """))
                .andExpect(status().isOk());

        String safeDetails = "Post-write attendance " + suffix;
        insertAudit(ORG_ID, "EMPLOYEE_UPDATED", "Employee", safeDetails);

        for (String token : new String[]{
                login("employee@workfora.com"),
                login("manager@workfora.com"),
                adminToken
        }) {
            MvcResult result = mockMvc.perform(get("/api/v1/dashboard/summary")
                            .header("Authorization", "Bearer " + token))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.totalEmployees").isNumber())
                    .andExpect(jsonPath("$.data.activeEmployees").isNumber())
                    .andExpect(jsonPath("$.data.attendanceToday").exists())
                    .andExpect(jsonPath("$.data.recentActivities").isArray())
                    .andReturn();

            JsonNode data = objectMapper.readTree(result.getResponse().getContentAsString()).path("data");
            Assertions.assertTrue(data.path("totalEmployees").asLong() >= 3);
            Assertions.assertTrue(data.path("activeEmployees").asLong() >= 3);
            Assertions.assertEquals(
                    data.path("totalEmployees").asLong(),
                    employeeRepositoryCountForOrg()
            );

            Set<String> actions = new HashSet<>(data.path("recentActivities").findValuesAsText("action"));
            Assertions.assertTrue(actions.stream().noneMatch(action ->
                    action.startsWith("OBLIGATION_")
                            || action.startsWith("BANK_")
                            || action.startsWith("PAYROLL_")
                            || action.startsWith("PAYSLIP_")
                            || action.startsWith("SALARY_")));
            Assertions.assertTrue(activityDetails(data.path("recentActivities")).contains(safeDetails));
            Assertions.assertTrue(data.path("recentActivities").findValuesAsText("details").stream()
                    .noneMatch(details -> details.contains("Dashboard Hidden Loan")
                            || details.contains("Hidden Bank")
                            || details.contains("payment")));
        }
    }

    private void assertNoFinancialActivity(String token, String expectedSafeDetails) throws Exception {
        JsonNode activities = summaryActivities(token);
        Set<String> details = activityDetails(activities);
        Assertions.assertTrue(details.contains(expectedSafeDetails));
        Assertions.assertTrue(activities.findValuesAsText("action").stream().noneMatch(action ->
                action.startsWith("OBLIGATION_")
                        || action.startsWith("BANK_")
                        || action.startsWith("PAYROLL_")
                        || action.startsWith("PAYSLIP_")
                        || action.startsWith("SALARY_")));
        Assertions.assertTrue(details.stream().noneMatch(detail ->
                detail.contains("payment")
                        || detail.contains("bank account")
                        || detail.contains("payroll")));
    }

    private JsonNode summaryActivities(String token) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/v1/dashboard/summary")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.recentActivities").isArray())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .path("data")
                .path("recentActivities");
    }

    private static Set<String> activityDetails(JsonNode activities) {
        return new HashSet<>(activities.findValuesAsText("details"));
    }

    private long employeeRepositoryCountForOrg() {
        Long count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM employees WHERE organization_id = ?",
                Long.class,
                UUID.fromString(ORG_ID)
        );
        return count == null ? 0L : count;
    }

    private void insertAudit(String organizationId, String action, String entityType, String details) {
        jdbcTemplate.update("""
                INSERT INTO audit_logs (
                    id, actor_user_id, organization_id, action, entity_type, entity_id, details,
                    created_at, updated_at
                ) VALUES (?, NULL, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """,
                UUID.randomUUID(),
                UUID.fromString(organizationId),
                action,
                entityType,
                UUID.randomUUID(),
                details
        );
    }

    private String insertUser(String prefix, String roleId) {
        UUID userId = UUID.randomUUID();
        String email = prefix + "-" + userId.toString().substring(0, 8) + "@workfora.test";
        String passwordHash = jdbcTemplate.queryForObject(
                "SELECT password_hash FROM users WHERE email = 'admin@workfora.com'",
                String.class
        );
        jdbcTemplate.update("""
                INSERT INTO users (
                    id, email, password_hash, enabled, email_verified, organization_id, created_at, updated_at
                ) VALUES (?, ?, ?, TRUE, TRUE, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """, userId, email, passwordHash, UUID.fromString(ORG_ID));
        jdbcTemplate.update(
                "INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)",
                userId,
                UUID.fromString(roleId)
        );
        return email;
    }

    private String createEmployee(String token, String suffix) throws Exception {
        MvcResult created = mockMvc.perform(post("/api/v1/employees")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "employeeNumber": "EMP-D-%s",
                                  "firstName": "Dashboard",
                                  "lastName": "Tester",
                                  "workEmail": "dash-%s@workfora.test",
                                  "status": "ACTIVE",
                                  "hireDate": "2020-03-01"
                                }
                                """.formatted(suffix, suffix)))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(created.getResponse().getContentAsString())
                .path("data")
                .path("id")
                .asText();
    }

    private String login(String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"Admin123!\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return result.getResponse().getContentAsString()
                .replaceAll("(?s).*\"accessToken\"\\s*:\\s*\"([^\"]+)\".*", "$1");
    }
}
