package com.workfora.employee;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.BeforeEach;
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
class EmployeeBankAccountApiIntegrationTest {

    private static final String SECRET_NUMBER = "BA391111222233334444";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private BankAccountCipher cipher;

    @Autowired
    private LegacyBankAccountEncryptor legacyBankAccountEncryptor;

    private String accessToken;

    @BeforeEach
    void login() throws Exception {
        accessToken = login("admin@workfora.com");
    }

    @Test
    void bankAccountsStayMaskedAndScoped() throws Exception {
        String employeeId = createEmployee(UUID.randomUUID().toString().substring(0, 8));

        MvcResult created = mockMvc.perform(post("/api/v1/employees/" + employeeId + "/bank-accounts")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "bankName": "Demo Bank",
                                  "accountHolder": "Contract Tester",
                                  "accountNumber": "%s",
                                  "currency": "eur",
                                  "primary": true
                                }
                                """.formatted(SECRET_NUMBER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accountNumber").value("BA39 **** **** **** 4444"))
                .andExpect(jsonPath("$.data.currency").value("EUR"))
                .andExpect(jsonPath("$.data.primary").value(true))
                .andExpect(jsonPath("$.data.verificationStatus").value("UNVERIFIED"))
                .andExpect(content().string(not(containsString(SECRET_NUMBER))))
                .andReturn();
        String accountId = idOf(created.getResponse().getContentAsString());
        String storedNumber = jdbcTemplate.queryForObject(
                "SELECT account_number FROM employee_bank_accounts WHERE id = ?",
                String.class,
                UUID.fromString(accountId)
        );
        Assertions.assertNotNull(storedNumber);
        Assertions.assertTrue(storedNumber.startsWith("v1:"));
        Assertions.assertFalse(storedNumber.contains(SECRET_NUMBER));
        Assertions.assertEquals(SECRET_NUMBER, cipher.decrypt(storedNumber));

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/bank-accounts")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "bankName": "Second Bank",
                                  "accountHolder": "Contract Tester",
                                  "accountNumber": "HR1210010051863000160",
                                  "currency": "EUR",
                                  "primary": true
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.primary").value(true))
                .andExpect(jsonPath("$.data.accountNumber").value(startsWith("HR12")))
                .andExpect(jsonPath("$.data.accountNumber").value(endsWith("0160")))
                .andExpect(content().string(not(containsString("HR1210010051863000160"))));

        mockMvc.perform(get("/api/v1/employees/" + employeeId + "/bank-accounts")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].bankName").value("Second Bank"))
                .andExpect(jsonPath("$.data[0].primary").value(true))
                .andExpect(jsonPath("$.data[1].bankName").value("Demo Bank"))
                .andExpect(jsonPath("$.data[1].primary").value(false))
                .andExpect(content().string(not(containsString(SECRET_NUMBER))));

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/bank-accounts/" + accountId + "/primary")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.primary").value(true));

        mockMvc.perform(get("/api/v1/employees/" + employeeId + "/bank-accounts")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.primary == true)].bankName", hasItem("Demo Bank")))
                .andExpect(jsonPath("$.data[?(@.primary == false)].bankName", hasItem("Second Bank")));

        mockMvc.perform(patch("/api/v1/employees/" + employeeId + "/bank-accounts/" + accountId)
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "bankName": "Demo Bank Updated",
                                  "accountHolder": "Contract Tester",
                                  "currency": "EUR",
                                  "primary": true
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bankName").value("Demo Bank Updated"))
                .andExpect(jsonPath("$.data.accountNumber").value("BA39 **** **** **** 4444"))
                .andExpect(content().string(not(containsString(SECRET_NUMBER))));

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/bank-accounts/" + accountId + "/verify")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.verificationStatus").value("VERIFIED"))
                .andExpect(jsonPath("$.data.verifiedAt").isNotEmpty());

        String confirmation = jdbcTemplate.queryForObject(
                "SELECT details FROM audit_logs WHERE entity_id = ? AND action = 'BANK_ACCOUNT_VERIFIED'",
                String.class,
                UUID.fromString(accountId)
        );
        Assertions.assertNotNull(confirmation);
        Assertions.assertTrue(confirmation.startsWith("Manually confirmed"));
        Assertions.assertFalse(confirmation.contains(SECRET_NUMBER));

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/bank-accounts")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "bankName": "Bad Currency Bank",
                                  "accountHolder": "Contract Tester",
                                  "accountNumber": "DE89370400440532013000",
                                  "currency": "ZZZ",
                                  "primary": false
                                }
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/employees/" + employeeId)
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString(SECRET_NUMBER))))
                .andExpect(content().string(not(containsString("Demo Bank"))));

        String auditDetails = jdbcTemplate.queryForObject(
                "SELECT details FROM audit_logs WHERE entity_id = ? AND action = 'BANK_ACCOUNT_CREATED'",
                String.class,
                UUID.fromString(accountId)
        );
        org.junit.jupiter.api.Assertions.assertNotNull(auditDetails);
        org.junit.jupiter.api.Assertions.assertFalse(auditDetails.contains(SECRET_NUMBER));
        org.junit.jupiter.api.Assertions.assertFalse(auditDetails.contains("111122223333"));
        org.junit.jupiter.api.Assertions.assertTrue(auditDetails.contains("4444"));

        Integer leakedAudits = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM audit_logs WHERE details LIKE ?",
                Integer.class,
                "%" + SECRET_NUMBER + "%"
        );
        org.junit.jupiter.api.Assertions.assertEquals(0, leakedAudits);

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/bank-accounts/" + accountId + "/archive")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.archived").value(true))
                .andExpect(jsonPath("$.data.primary").value(false));

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/bank-accounts/" + accountId + "/verify")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/employees/" + employeeId + "/bank-accounts")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[?(@.archived == true)].bankName", hasItem("Demo Bank Updated")));
    }

    @Test
    void bankAccountsRequireBankPermissionsAndTheCurrentOrganization() throws Exception {
        mockMvc.perform(get("/api/v1/employees/66666666-6666-6666-6666-666666666661/bank-accounts"))
                .andExpect(status().isUnauthorized());

        String managerToken = login("manager@workfora.com");
        mockMvc.perform(get("/api/v1/employees/66666666-6666-6666-6666-666666666661/bank-accounts")
                        .header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/employees/66666666-6666-6666-6666-666666666661/bank-accounts")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "bankName": "Demo Bank",
                                  "accountHolder": "Alex Admin",
                                  "accountNumber": "BA391111222233334444",
                                  "currency": "EUR",
                                  "primary": true
                                }
                                """))
                .andExpect(status().isForbidden());

        String employeeToken = login("employee@workfora.com");
        mockMvc.perform(get("/api/v1/employees/66666666-6666-6666-6666-666666666663/bank-accounts")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isForbidden());

        Integer restrictedGrants = jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM role_permissions rp
                JOIN roles r ON r.id = rp.role_id
                JOIN permissions p ON p.id = rp.permission_id
                WHERE r.code IN ('HR_OFFICER', 'DEPT_MANAGER', 'EMPLOYEE', 'ORG_ADMIN')
                  AND p.code IN ('employee:bank:read', 'employee:bank:write')
                """, Integer.class);
        org.junit.jupiter.api.Assertions.assertEquals(0, restrictedGrants);

        Integer adminGrants = jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM role_permissions rp
                JOIN roles r ON r.id = rp.role_id
                JOIN permissions p ON p.id = rp.permission_id
                WHERE r.code IN ('SUPER_ADMIN', 'HR_ADMIN')
                  AND p.code IN ('employee:bank:read', 'employee:bank:write')
                """, Integer.class);
        org.junit.jupiter.api.Assertions.assertEquals(4, adminGrants);

        mockMvc.perform(get("/api/v1/employees/00000000-0000-0000-0000-000000000099/bank-accounts")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isNotFound());

        UUID otherOrgId = UUID.randomUUID();
        UUID otherEmployeeId = UUID.randomUUID();
        jdbcTemplate.update("""
                INSERT INTO organizations (
                    id, name, slug, timezone, default_currency, working_days, work_start_time, work_end_time, created_at, updated_at
                ) VALUES (?, 'Other Org', ?, 'UTC', 'USD', 'MON,TUE,WED,THU,FRI', '09:00', '17:00', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """, otherOrgId, "bank-" + otherOrgId.toString().substring(0, 8));
        jdbcTemplate.update("""
                INSERT INTO employees (
                    id, organization_id, employee_number, first_name, last_name, work_email, status, created_at, updated_at
                ) VALUES (?, ?, ?, 'Other', 'Person', ?, 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """, otherEmployeeId, otherOrgId, "EMP-" + otherOrgId.toString().substring(0, 8), "bank-" + otherEmployeeId + "@example.com");

        mockMvc.perform(get("/api/v1/employees/" + otherEmployeeId + "/bank-accounts")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void existingPlaintextAccountNumbersAreEncryptedInPlace() throws Exception {
        String employeeId = createEmployee(UUID.randomUUID().toString().substring(0, 8));
        UUID organizationId = jdbcTemplate.queryForObject(
                "SELECT organization_id FROM employees WHERE id = ?",
                UUID.class,
                UUID.fromString(employeeId)
        );
        UUID accountId = UUID.randomUUID();
        String plaintext = "DE89370400440532013000";
        jdbcTemplate.update("""
                INSERT INTO employee_bank_accounts (
                    id, organization_id, employee_id, bank_name, account_holder, account_number,
                    currency, primary_account, verification_status, archived, created_at, updated_at
                ) VALUES (?, ?, ?, 'Legacy Bank', 'Legacy Holder', ?, 'EUR', FALSE, 'UNVERIFIED', FALSE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """, accountId, organizationId, UUID.fromString(employeeId), plaintext);

        legacyBankAccountEncryptor.encryptStoredPlaintext();

        String stored = jdbcTemplate.queryForObject(
                "SELECT account_number FROM employee_bank_accounts WHERE id = ?",
                String.class,
                accountId
        );
        Assertions.assertNotNull(stored);
        Assertions.assertTrue(stored.startsWith("v1:"));
        Assertions.assertFalse(stored.contains(plaintext));
        Assertions.assertEquals(plaintext, cipher.decrypt(stored));
    }

    private String createEmployee(String suffix) throws Exception {
        MvcResult created = mockMvc.perform(post("/api/v1/employees")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "employeeNumber": "EMP-%s",
                                  "firstName": "Bank",
                                  "lastName": "Tester",
                                  "workEmail": "bank-%s@workfora.test",
                                  "status": "ACTIVE",
                                  "hireDate": "2020-03-01"
                                }
                                """.formatted(suffix, suffix)))
                .andExpect(status().isOk())
                .andReturn();
        return idOf(created.getResponse().getContentAsString());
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

    private static String idOf(String body) {
        return body.replaceAll("(?s).*\"id\"\\s*:\\s*\"([^\"]+)\".*", "$1");
    }
}
