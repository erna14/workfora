package com.workfora.leave;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("local")
class LeaveApiIntegrationTest {

    private static final String EMPLOYEE_ID = "66666666-6666-6666-6666-666666666663";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void employeeCreatesOwnRequestAndCannotSpoofEmployeeId() throws Exception {
        String token = login("employee@workfora.com");
        String typeId = typeId(token, "ANNUAL");
        MvcResult result = create(token, typeId, "2091-06-02", "2091-06-04", "Summer", EMPLOYEE_ID.replace('3', '1'));

        JsonNode data = json(result).path("data");
        assertThat(data.path("employeeId").asText()).isEqualTo(EMPLOYEE_ID);
        assertThat(data.path("employeeName").asText()).isEqualTo("Jamie Employee");
        assertThat(data.path("leaveTypeCode").asText()).isEqualTo("ANNUAL");
        assertThat(data.path("leaveTypeName").asText()).isEqualTo("Annual Leave");
        assertThat(data.path("status").asText()).isEqualTo("PENDING");
        assertThat(data.path("days").decimalValue()).isEqualByComparingTo("3");
    }

    @Test
    void rejectsEndBeforeStartAndCrossYearRanges() throws Exception {
        String token = login("employee@workfora.com");
        String typeId = typeId(token, "ANNUAL");

        mockMvc.perform(post("/api/v1/leave/requests")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson(typeId, "2092-05-04", "2092-05-01", null)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("End date must be on or after start date"));

        mockMvc.perform(post("/api/v1/leave/requests")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson(typeId, "2092-12-30", "2093-01-02", null)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Leave requests must start and end in the same calendar year"));
    }

    @Test
    void rejectsOverlappingPendingOrApprovedRequests() throws Exception {
        String token = login("employee@workfora.com");
        String typeId = typeId(token, "SICK");
        create(token, typeId, "2094-04-01", "2094-04-03", null, null);

        mockMvc.perform(post("/api/v1/leave/requests")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson(typeId, "2094-04-03", "2094-04-04", null)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("This request overlaps an existing pending or approved leave request"));
    }

    @Test
    void rejectsCappedLeaveBeyondAvailableBalanceAndAllowsUnlimitedUnpaid() throws Exception {
        String token = login("employee@workfora.com");
        String annual = typeId(token, "ANNUAL");
        mockMvc.perform(post("/api/v1/leave/requests")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson(annual, "2081-01-01", "2081-01-21", null)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("This request exceeds the available leave balance"));

        String unpaid = typeId(token, "UNPAID");
        MvcResult created = create(token, unpaid, "2082-01-01", "2082-02-09", "Extended", null);
        assertThat(json(created).path("data").path("days").decimalValue()).isEqualByComparingTo("40");

        mockMvc.perform(get("/api/v1/leave/balances")
                        .header("Authorization", "Bearer " + token)
                        .param("year", "2082")
                        .param("employeeId", EMPLOYEE_ID))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].unlimited").value(true))
                .andExpect(jsonPath("$.data[0].available").doesNotExist());
    }

    @Test
    void managerApprovesOnceAndASecondReviewIsRejected() throws Exception {
        String employee = login("employee@workfora.com");
        String manager = login("manager@workfora.com");
        String typeId = typeId(employee, "ANNUAL");
        String id = json(create(employee, typeId, "2083-03-10", "2083-03-10", null, null)).path("data").path("id").asText();

        mockMvc.perform(post("/api/v1/leave/requests/" + id + "/approve")
                        .header("Authorization", "Bearer " + employee))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/leave/requests/" + id + "/approve")
                        .header("Authorization", "Bearer " + manager)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reviewNotes\":\"Approved for the day\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"))
                .andExpect(jsonPath("$.data.reviewNotes").value("Approved for the day"));

        mockMvc.perform(post("/api/v1/leave/requests/" + id + "/reject")
                        .header("Authorization", "Bearer " + manager)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reviewNotes\":\"Too late\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Only pending requests can be reviewed"));

        mockMvc.perform(get("/api/v1/leave/balances")
                        .header("Authorization", "Bearer " + employee)
                        .param("year", "2083"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].used").value(1))
                .andExpect(jsonPath("$.data[0].pending").value(0))
                .andExpect(jsonPath("$.data[0].available").value(19));
    }

    @Test
    void rejectReleasesPendingAndAllowsANewRequestOnThoseDates() throws Exception {
        String employee = login("employee@workfora.com");
        String manager = login("manager@workfora.com");
        String typeId = typeId(employee, "SICK");
        String id = json(create(employee, typeId, "2084-04-08", "2084-04-09", null, null)).path("data").path("id").asText();

        mockMvc.perform(post("/api/v1/leave/requests/" + id + "/reject")
                        .header("Authorization", "Bearer " + manager)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reviewNotes\":\"Need coverage\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REJECTED"));

        create(employee, typeId, "2084-04-08", "2084-04-09", "Retry", null);
    }

    @Test
    void employeeWithdrawsOnlyTheirOwnPendingRequest() throws Exception {
        String employee = login("employee@workfora.com");
        String manager = login("manager@workfora.com");
        String typeId = typeId(employee, "ANNUAL");
        String ownId = json(create(employee, typeId, "2085-05-12", "2085-05-12", null, null)).path("data").path("id").asText();
        String managerId = json(create(manager, typeId, "2085-05-20", "2085-05-20", null, null)).path("data").path("id").asText();

        mockMvc.perform(post("/api/v1/leave/requests/" + managerId + "/withdraw")
                        .header("Authorization", "Bearer " + employee))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/leave/requests/" + ownId + "/withdraw")
                        .header("Authorization", "Bearer " + employee))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("WITHDRAWN"));

        mockMvc.perform(post("/api/v1/leave/requests/" + ownId + "/approve")
                        .header("Authorization", "Bearer " + manager))
                .andExpect(status().isBadRequest());

        create(employee, typeId, "2085-05-12", "2085-05-12", "After withdraw", null);
    }

    @Test
    void employeeCannotSeeAPeerAndManagerCannotReviewAnotherDepartment() throws Exception {
        String employee = login("employee@workfora.com");
        String manager = login("manager@workfora.com");
        String admin = login("admin@workfora.com");
        String typeId = typeId(employee, "ANNUAL");

        String managerRequest = json(create(manager, typeId, "2086-08-03", "2086-08-03", null, null))
                .path("data").path("id").asText();
        String managerEmployeeId = json(create(manager, typeId, "2086-08-11", "2086-08-11", null, null))
                .path("data").path("employeeId").asText();
        JsonNode adminRequest = json(create(admin, typeId, "2087-09-01", "2087-09-01", null, null)).path("data");

        mockMvc.perform(get("/api/v1/leave/requests")
                        .header("Authorization", "Bearer " + employee)
                        .param("size", "100"))
                .andExpect(status().isOk())
                .andExpect(result -> {
                    JsonNode rows = json(result).path("data");
                    for (JsonNode row : rows) {
                        assertThat(row.path("employeeId").asText()).isEqualTo(EMPLOYEE_ID);
                        assertThat(row.path("id").asText()).isNotEqualTo(managerRequest);
                    }
                });

        mockMvc.perform(get("/api/v1/leave/balances")
                        .header("Authorization", "Bearer " + employee)
                        .param("employeeId", managerEmployeeId)
                        .param("year", "2086"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/leave/requests/" + adminRequest.path("id").asText() + "/approve")
                        .header("Authorization", "Bearer " + manager))
                .andExpect(status().isForbidden());

        MvcResult managerList = mockMvc.perform(get("/api/v1/leave/requests")
                        .header("Authorization", "Bearer " + manager)
                        .param("size", "100")
                        .param("search", "Alex"))
                .andExpect(status().isOk())
                .andReturn();
        for (JsonNode row : json(managerList).path("data")) {
            assertThat(row.path("id").asText()).isNotEqualTo(adminRequest.path("id").asText());
        }
    }

    @Test
    void newOrganizationReceivesDefaultTypesAndCannotSeeAnotherTenant() throws Exception {
        String email = "leave-owner-" + UUID.randomUUID() + "@example.com";
        MvcResult registered = mockMvc.perform(post("/api/v1/auth/register/organization")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registrationJson(email, "Leave Catalog " + UUID.randomUUID().toString().substring(0, 8))))
                .andExpect(status().isOk())
                .andReturn();
        String verification = json(registered).path("data").path("developmentVerificationToken").asText();
        mockMvc.perform(post("/api/v1/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"" + verification + "\"}"))
                .andExpect(status().isOk());

        String token = login(email);
        MvcResult types = mockMvc.perform(get("/api/v1/leave/types").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(codes(types)).contains("ANNUAL", "SICK", "UNPAID");
        for (JsonNode type : json(types).path("data")) {
            if ("ANNUAL".equals(type.path("code").asText())) {
                assertThat(type.path("maxDaysPerYear").asInt()).isEqualTo(20);
            }
        }

        String demoRequest = json(create(login("employee@workfora.com"), typeId(login("employee@workfora.com"), "ANNUAL"),
                "2088-10-06", "2088-10-06", null, null)).path("data").path("id").asText();

        MvcResult foreign = mockMvc.perform(get("/api/v1/leave/requests").header("Authorization", "Bearer " + token).param("size", "50"))
                .andExpect(status().isOk())
                .andReturn();
        for (JsonNode row : json(foreign).path("data")) {
            assertThat(row.path("id").asText()).isNotEqualTo(demoRequest);
        }

        mockMvc.perform(post("/api/v1/leave/requests/" + demoRequest + "/approve")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNotFound());
    }

    @Test
    void summaryEndpointReturnsScopedTotalsWithoutNullFilterCrash() throws Exception {
        String token = login("admin@workfora.com");
        mockMvc.perform(get("/api/v1/leave/summary")
                        .header("Authorization", "Bearer " + token)
                        .param("from", "2026-12-01")
                        .param("to", "2026-12-31"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.onLeaveNow").isNumber())
                .andExpect(jsonPath("$.data.pendingRequests").isNumber())
                .andExpect(jsonPath("$.data.approvedInPeriod").isNumber())
                .andExpect(jsonPath("$.data.upcomingApproved").isArray());
    }

    @Test
    void employeeCannotCreateHolidays() throws Exception {
        String token = login("employee@workfora.com");
        mockMvc.perform(post("/api/v1/leave/holidays")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Unauthorized day","holidayDate":"2099-12-31"}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void concurrentApprovalUpdatesTheBalanceOnce() throws Exception {
        String employee = login("employee@workfora.com");
        String manager = login("manager@workfora.com");
        String typeId = typeId(employee, "ANNUAL");
        String id = json(create(employee, typeId, "2080-01-16", "2080-01-16", null, null)).path("data").path("id").asText();

        int threads = 2;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger successes = new AtomicInteger();
        AtomicInteger failures = new AtomicInteger();
        List<Future<?>> futures = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            futures.add(pool.submit(() -> {
                try {
                    start.await(5, TimeUnit.SECONDS);
                    MvcResult result = mockMvc.perform(post("/api/v1/leave/requests/" + id + "/approve")
                                    .header("Authorization", "Bearer " + manager)
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content("{\"reviewNotes\":\"once\"}"))
                            .andReturn();
                    if (result.getResponse().getStatus() == 200) {
                        successes.incrementAndGet();
                    } else {
                        failures.incrementAndGet();
                    }
                } catch (Exception ex) {
                    failures.incrementAndGet();
                }
            }));
        }
        start.countDown();
        for (Future<?> future : futures) {
            future.get(15, TimeUnit.SECONDS);
        }
        pool.shutdownNow();

        assertThat(successes.get()).isEqualTo(1);
        assertThat(failures.get()).isEqualTo(1);

        MvcResult balances = mockMvc.perform(get("/api/v1/leave/balances")
                        .header("Authorization", "Bearer " + employee)
                        .param("year", "2080"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode annual = null;
        for (JsonNode row : json(balances).path("data")) {
            if ("ANNUAL".equals(row.path("leaveTypeCode").asText())) {
                annual = row;
            }
        }
        assertThat(annual).isNotNull();
        assertThat(annual.path("used").decimalValue()).isEqualByComparingTo("1");
        assertThat(annual.path("pending").decimalValue()).isEqualByComparingTo("0");
    }

    private List<String> codes(MvcResult result) throws Exception {
        List<String> codes = new ArrayList<>();
        for (JsonNode type : json(result).path("data")) {
            codes.add(type.path("code").asText());
        }
        return codes;
    }

    private MvcResult create(String token, String typeId, String start, String end, String reason, String spoofedEmployeeId) throws Exception {
        String extra = spoofedEmployeeId == null ? "" : ",\"employeeId\":\"" + spoofedEmployeeId + "\"";
        return mockMvc.perform(post("/api/v1/leave/requests")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson(typeId, start, end, reason).replace("}", extra + "}")))
                .andExpect(status().isOk())
                .andReturn();
    }

    private String typeId(String token, String code) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/v1/leave/types")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        for (JsonNode type : json(result).path("data")) {
            if (code.equals(type.path("code").asText())) {
                return type.path("id").asText();
            }
        }
        throw new AssertionError("Missing leave type " + code);
    }

    private JsonNode json(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private String login(String email) throws Exception {
        MvcResult login = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"Admin123!\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return json(login).path("data").path("accessToken").asText();
    }

    private static String requestJson(String typeId, String start, String end, String reason) {
        String reasonJson = reason == null ? "" : ",\"reason\":\"" + reason + "\"";
        return """
                {"leaveTypeId":"%s","startDate":"%s","endDate":"%s"%s}
                """.formatted(typeId, start, end, reasonJson);
    }

    private static String registrationJson(String email, String orgName) {
        return """
                {
                  "account": {
                    "firstName": "Ada",
                    "lastName": "Lovelace",
                    "email": "%s",
                    "password": "Admin123!",
                    "confirmPassword": "Admin123!",
                    "acceptTerms": true
                  },
                  "organization": {
                    "name": "%s",
                    "companyEmail": "%s",
                    "industry": "Technology",
                    "companySize": "11-50",
                    "country": "US",
                    "timezone": "UTC"
                  }
                }
                """.formatted(email, orgName, email);
    }
}
