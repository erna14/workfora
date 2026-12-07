package com.workfora.employee;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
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
class EmployeeApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private String accessToken;

    @BeforeEach
    void login() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"admin@workfora.com","password":"Admin123!"}
                                """))
                .andExpect(status().isOk())
                .andReturn();
        String body = result.getResponse().getContentAsString();
        accessToken = body.replaceAll("(?s).*\"accessToken\"\\s*:\\s*\"([^\"]+)\".*", "$1");
    }

    @Test
    void listEmployeesIsPaginated() throws Exception {
        mockMvc.perform(get("/api/v1/employees")
                        .param("page", "0")
                        .param("size", "10")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").isArray())
                .andExpect(jsonPath("$.meta.page").value(0))
                .andExpect(jsonPath("$.meta.size").value(10))
                .andExpect(jsonPath("$.meta.totalElements").isNumber());
    }

    @Test
    void listEmployeesRejectsUnauthenticated() throws Exception {
        mockMvc.perform(get("/api/v1/employees"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void employmentContractAndAddressLifecycle() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String employeeId = createEmployee(suffix);

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/contracts")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "employmentType": "Full-time",
                                  "contractType": "Permanent",
                                  "startDate": "2024-01-01",
                                  "probationEndDate": "2024-04-01",
                                  "workArrangement": "HYBRID",
                                  "weeklyHours": 40,
                                  "status": "CURRENT"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CURRENT"))
                .andExpect(jsonPath("$.data.employmentType").value("Full-time"));

        MvcResult replacement = mockMvc.perform(post("/api/v1/employees/" + employeeId + "/contracts")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "employmentType": "Part-time",
                                  "contractType": "Fixed-term",
                                  "startDate": "2025-01-01",
                                  "endDate": "2025-12-31",
                                  "workArrangement": "REMOTE",
                                  "weeklyHours": 20,
                                  "status": "CURRENT"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CURRENT"))
                .andReturn();
        String contractId = idOf(replacement.getResponse().getContentAsString());

        mockMvc.perform(get("/api/v1/employees/" + employeeId + "/contracts")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].status").value("CURRENT"))
                .andExpect(jsonPath("$.data[0].employmentType").value("Part-time"))
                .andExpect(jsonPath("$.data[1].status").value("ENDED"))
                .andExpect(jsonPath("$.data[1].employmentType").value("Full-time"))
                .andExpect(jsonPath("$.data[1].endDate").value("2024-12-31"))
                .andExpect(jsonPath("$.data[1].terminationReason").doesNotExist());

        mockMvc.perform(get("/api/v1/employees/" + employeeId)
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"))
                .andExpect(jsonPath("$.data.hireDate").value("2020-03-01"));

        mockMvc.perform(patch("/api/v1/employees/" + employeeId + "/contracts/" + contractId)
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "employmentType": "Part-time",
                                  "contractType": "Fixed-term",
                                  "startDate": "2025-01-01",
                                  "endDate": "2025-12-31",
                                  "workArrangement": "ONSITE",
                                  "weeklyHours": 32,
                                  "status": "CURRENT"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.weeklyHours").value(32))
                .andExpect(jsonPath("$.data.workArrangement").value("ONSITE"));

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/contracts")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "employmentType": "Full-time",
                                  "contractType": "Permanent",
                                  "startDate": "2026-01-01",
                                  "probationEndDate": "2025-01-01",
                                  "workArrangement": "ONSITE",
                                  "status": "ENDED"
                                }
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/v1/employees/" + employeeId + "/contracts/" + contractId)
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "employmentType": "Part-time",
                                  "contractType": "Fixed-term",
                                  "startDate": "2025-06-01",
                                  "endDate": "2025-01-01",
                                  "workArrangement": "ONSITE",
                                  "status": "CURRENT"
                                }
                                """))
                .andExpect(status().isBadRequest());

        MvcResult address = mockMvc.perform(post("/api/v1/employees/" + employeeId + "/addresses")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "line1": "1 Harbour Street",
                                  "city": "Split",
                                  "country": "Croatia",
                                  "primary": true
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.primary").value(true))
                .andReturn();
        String addressId = idOf(address.getResponse().getContentAsString());

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/addresses")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "line1": "9 Pine Road",
                                  "city": "Zagreb",
                                  "country": "Croatia",
                                  "primary": true
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.primary").value(true));

        mockMvc.perform(get("/api/v1/employees/" + employeeId + "/addresses")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].primary").value(true))
                .andExpect(jsonPath("$.data[0].line1").value("9 Pine Road"))
                .andExpect(jsonPath("$.data[1].primary").value(false))
                .andExpect(jsonPath("$.data[1].line1").value("1 Harbour Street"));

        mockMvc.perform(patch("/api/v1/employees/" + employeeId + "/addresses/" + addressId)
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "line1": "1 Harbour Street",
                                  "line2": "Flat 2",
                                  "city": "Split",
                                  "postalCode": "21000",
                                  "country": "Croatia",
                                  "primary": false
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.line2").value("Flat 2"))
                .andExpect(jsonPath("$.data.primary").value(false));
    }

    @Test
    void expiredContractEndDateDoesNotTerminateTheEmployee() throws Exception {
        String employeeId = createEmployee(UUID.randomUUID().toString().substring(0, 8));
        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/contracts")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "employmentType": "Full-time",
                                  "contractType": "Fixed-term",
                                  "startDate": "2020-01-01",
                                  "endDate": "2020-06-01",
                                  "workArrangement": "ONSITE",
                                  "status": "CURRENT"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CURRENT"));

        mockMvc.perform(get("/api/v1/employees/" + employeeId)
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));
    }

    @Test
    void contractWritesRequireEmployeeWriteAndStayInsideTheOrganization() throws Exception {
        mockMvc.perform(get("/api/v1/employees/66666666-6666-6666-6666-666666666661/contracts"))
                .andExpect(status().isUnauthorized());

        String managerToken = login("manager@workfora.com");
        mockMvc.perform(post("/api/v1/employees/66666666-6666-6666-6666-666666666661/contracts")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "employmentType": "Full-time",
                                  "contractType": "Permanent",
                                  "startDate": "2024-01-01",
                                  "workArrangement": "ONSITE",
                                  "status": "CURRENT"
                                }
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/employees/00000000-0000-0000-0000-000000000099/contracts")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isNotFound());

        UUID otherOrgId = UUID.randomUUID();
        UUID otherEmployeeId = UUID.randomUUID();
        UUID otherLocationId = UUID.randomUUID();
        jdbcTemplate.update("""
                INSERT INTO organizations (
                    id, name, slug, timezone, default_currency, working_days, work_start_time, work_end_time, created_at, updated_at
                ) VALUES (?, 'Other Org', ?, 'UTC', 'USD', 'MON,TUE,WED,THU,FRI', '09:00', '17:00', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """, otherOrgId, "other-" + otherOrgId.toString().substring(0, 8));
        jdbcTemplate.update("""
                INSERT INTO employees (
                    id, organization_id, employee_number, first_name, last_name, work_email, status, created_at, updated_at
                ) VALUES (?, ?, ?, 'Other', 'Person', ?, 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """, otherEmployeeId, otherOrgId, "EMP-" + otherOrgId.toString().substring(0, 8), "other-" + otherEmployeeId + "@example.com");
        jdbcTemplate.update("""
                INSERT INTO locations (id, organization_id, name, timezone, created_at, updated_at)
                VALUES (?, ?, 'Other site', 'UTC', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """, otherLocationId, otherOrgId);

        mockMvc.perform(get("/api/v1/employees/" + otherEmployeeId + "/addresses")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isNotFound());

        String employeeId = createEmployee(UUID.randomUUID().toString().substring(0, 8));
        mockMvc.perform(patch("/api/v1/employees/" + employeeId)
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"locationId\":\"" + otherLocationId + "\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/v1/employees/" + employeeId)
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"managerId\":\"" + employeeId + "\"}"))
                .andExpect(status().isBadRequest());
    }

    private String createEmployee(String suffix) throws Exception {
        MvcResult created = mockMvc.perform(post("/api/v1/employees")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "employeeNumber": "EMP-%s",
                                  "firstName": "Contract",
                                  "lastName": "Tester",
                                  "workEmail": "contract-%s@workfora.test",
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
        return idOfToken(result.getResponse().getContentAsString());
    }

    private static String idOf(String body) {
        return body.replaceAll("(?s).*\"id\"\\s*:\\s*\"([^\"]+)\".*", "$1");
    }

    private static String idOfToken(String body) {
        return body.replaceAll("(?s).*\"accessToken\"\\s*:\\s*\"([^\"]+)\".*", "$1");
    }
}
