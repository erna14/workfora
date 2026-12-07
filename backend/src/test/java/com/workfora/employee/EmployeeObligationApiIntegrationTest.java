package com.workfora.employee;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.workfora.common.exception.BusinessException;
import com.workfora.employee.dto.ObligationDtos.ManualPaymentRequest;
import com.workfora.security.UserPrincipal;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessException;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("local")
class EmployeeObligationApiIntegrationTest {

    private static final String ORG_ID = "11111111-1111-1111-1111-111111111111";
    private static final String ADMIN_USER = "77777777-7777-7777-7777-777777777771";
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private EmployeeObligationService obligationService;

    private String accessToken;

    @BeforeEach
    void login() throws Exception {
        accessToken = login("admin@workfora.com");
    }

    @Test
    void obligationsSupportManualRepaymentAndKeepHistory() throws Exception {
        String employeeId = createEmployee(UUID.randomUUID().toString().substring(0, 8));

        MvcResult created = mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "obligationType": "LOAN",
                                  "name": "Lifecycle Loan",
                                  "originalAmount": 1000.00,
                                  "currency": "eur",
                                  "monthlyDeductionAmount": 100.00,
                                  "deductionPriority": 1,
                                  "startDate": "2026-01-01"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"))
                .andExpect(jsonPath("$.data.currency").value("EUR"))
                .andExpect(jsonPath("$.data.remainingBalance").value(1000.00))
                .andExpect(jsonPath("$.data.hasPayments").value(false))
                .andReturn();
        String loanId = idOf(created.getResponse().getContentAsString());

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "obligationType": "SALARY_ADVANCE",
                                  "name": "Travel Advance",
                                  "originalAmount": 200.00,
                                  "currency": "EUR",
                                  "monthlyDeductionAmount": 50.00,
                                  "startDate": "2026-02-01",
                                  "endDate": "2026-06-01"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.obligationType").value("SALARY_ADVANCE"));

        mockMvc.perform(get("/api/v1/employees/" + employeeId + "/obligations")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[*].name", hasItem("Lifecycle Loan")))
                .andExpect(jsonPath("$.data[*].name", hasItem("Travel Advance")));

        mockMvc.perform(patch("/api/v1/employees/" + employeeId + "/obligations/" + loanId)
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Lifecycle Loan Updated",
                                  "currency": "USD",
                                  "originalAmount": 1200.00,
                                  "monthlyDeductionAmount": 150.00,
                                  "deductionPriority": 2,
                                  "startDate": "2026-01-01",
                                  "remainingBalance": 1.00
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Lifecycle Loan Updated"))
                .andExpect(jsonPath("$.data.currency").value("USD"))
                .andExpect(jsonPath("$.data.originalAmount").value(1200.00))
                .andExpect(jsonPath("$.data.remainingBalance").value(1200.00));

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations/" + loanId + "/payments")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "amount": 200.00, "paymentDate": "2026-03-01" }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.remainingBalance").value(1000.00))
                .andExpect(jsonPath("$.data.status").value("ACTIVE"))
                .andExpect(jsonPath("$.data.payments[0].source").value("MANUAL"))
                .andExpect(jsonPath("$.data.payments[0].amount").value(200.00))
                .andExpect(jsonPath("$.data.payments[0].currency").value("USD"));

        Integer linkedPayroll = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM employee_obligation_payments WHERE obligation_id = ? AND (payroll_period_id IS NOT NULL OR payslip_id IS NOT NULL OR source <> 'MANUAL')",
                Integer.class,
                UUID.fromString(loanId)
        );
        Assertions.assertEquals(0, linkedPayroll);

        mockMvc.perform(patch("/api/v1/employees/" + employeeId + "/obligations/" + loanId)
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Lifecycle Loan Renamed",
                                  "currency": "EUR",
                                  "originalAmount": 1200.00,
                                  "monthlyDeductionAmount": 100.00,
                                  "deductionPriority": 2,
                                  "startDate": "2026-01-01"
                                }
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/v1/employees/" + employeeId + "/obligations/" + loanId)
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Lifecycle Loan Renamed",
                                  "currency": "USD",
                                  "originalAmount": 1200.00,
                                  "monthlyDeductionAmount": 100.00,
                                  "deductionPriority": 2,
                                  "startDate": "2026-01-01"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Lifecycle Loan Renamed"))
                .andExpect(jsonPath("$.data.remainingBalance").value(1000.00));

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations/" + loanId + "/pause")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PAUSED"));
        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations/" + loanId + "/payments")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "amount": 10.00, "paymentDate": "2026-03-02" }
                                """))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations/" + loanId + "/resume")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations/" + loanId + "/payments")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "amount": 5000.00, "paymentDate": "2026-03-03" }
                                """))
                .andExpect(status().isBadRequest());

        MvcResult clearing = mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "obligationType": "OTHER_DEDUCTION",
                                  "name": "Clearing Deduction",
                                  "originalAmount": 80.00,
                                  "currency": "EUR",
                                  "monthlyDeductionAmount": 80.00,
                                  "startDate": "2026-01-15"
                                }
                                """))
                .andExpect(status().isOk())
                .andReturn();
        String clearingId = idOf(clearing.getResponse().getContentAsString());
        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations/" + clearingId + "/payments")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "amount": 80.00, "paymentDate": "2026-04-01" }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.remainingBalance").value(0))
                .andExpect(jsonPath("$.data.status").value("PAID"));
        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations/" + clearingId + "/payments")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "amount": 1.00, "paymentDate": "2026-04-02" }
                                """))
                .andExpect(status().isBadRequest());

        MvcResult cancelled = mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "obligationType": "LOAN",
                                  "name": "Cancelled Loan",
                                  "originalAmount": 50.00,
                                  "currency": "EUR",
                                  "monthlyDeductionAmount": 10.00,
                                  "startDate": "2026-01-01"
                                }
                                """))
                .andExpect(status().isOk())
                .andReturn();
        String cancelledId = idOf(cancelled.getResponse().getContentAsString());
        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations/" + cancelledId + "/cancel")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "reason": "Left before repayment" }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"))
                .andExpect(jsonPath("$.data.remainingBalance").value(50.00))
                .andExpect(jsonPath("$.data.cancellationReason").value("Left before repayment"))
                .andExpect(jsonPath("$.data.cancelledAt").isNotEmpty());
        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations/" + cancelledId + "/payments")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "amount": 10.00, "paymentDate": "2026-05-01" }
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "obligationType": "LOAN",
                                  "name": "Bad Currency",
                                  "originalAmount": 10.00,
                                  "currency": "ZZZ",
                                  "monthlyDeductionAmount": 10.00,
                                  "startDate": "2026-01-01"
                                }
                                """))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "obligationType": "LOAN",
                                  "name": "Bad Dates",
                                  "originalAmount": 10.00,
                                  "currency": "EUR",
                                  "monthlyDeductionAmount": 10.00,
                                  "startDate": "2026-05-01",
                                  "endDate": "2026-01-01"
                                }
                                """))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "obligationType": "LOAN",
                                  "name": "Too Large Monthly",
                                  "originalAmount": 10.00,
                                  "currency": "EUR",
                                  "monthlyDeductionAmount": 25.00,
                                  "startDate": "2026-01-01"
                                }
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/employees/" + employeeId)
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("Lifecycle Loan"))))
                .andExpect(content().string(not(containsString("Cancelled Loan"))));

        String createdAudit = jdbcTemplate.queryForObject(
                "SELECT details FROM audit_logs WHERE entity_id = ? AND action = 'OBLIGATION_CREATED'",
                String.class,
                UUID.fromString(loanId)
        );
        Assertions.assertNotNull(createdAudit);
        Assertions.assertTrue(createdAudit.contains("Lifecycle Loan"));
        Assertions.assertTrue(createdAudit.contains("1000.00"));
        Assertions.assertTrue(createdAudit.contains("EUR"));
        Assertions.assertFalse(createdAudit.contains("@"));

        String paymentAudit = jdbcTemplate.queryForObject(
                "SELECT details FROM audit_logs WHERE entity_id = ? AND action = 'OBLIGATION_PAYMENT_RECORDED'",
                String.class,
                UUID.fromString(loanId)
        );
        Assertions.assertNotNull(paymentAudit);
        Assertions.assertTrue(paymentAudit.contains("200.00"));
        Assertions.assertTrue(paymentAudit.contains("USD"));
    }

    @Test
    void manualPaymentsStayImmutableAfterObligationEditsAndDirectSql() throws Exception {
        String employeeId = createEmployee(UUID.randomUUID().toString().substring(0, 8));
        MvcResult created = mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "obligationType": "LOAN",
                                  "name": "Immutable Loan",
                                  "originalAmount": 500.00,
                                  "currency": "EUR",
                                  "monthlyDeductionAmount": 50.00,
                                  "deductionPriority": 0,
                                  "startDate": "2026-01-01"
                                }
                                """))
                .andExpect(status().isOk())
                .andReturn();
        String loanId = idOf(created.getResponse().getContentAsString());

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations/" + loanId + "/payments")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "amount": 100.00, "paymentDate": "2026-12-07" }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.payments.length()").value(1))
                .andExpect(jsonPath("$.data.payments[0].amount").value(100.00))
                .andExpect(jsonPath("$.data.payments[0].paymentDate").value("2026-12-07"))
                .andExpect(jsonPath("$.data.payments[0].source").value("MANUAL"))
                .andExpect(jsonPath("$.data.payments[0].status").value("APPLIED"));

        Map<String, Object> originalPayment = paymentRow(loanId);

        mockMvc.perform(patch("/api/v1/employees/" + employeeId + "/obligations/" + loanId)
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Immutable Loan Renamed",
                                  "monthlyDeductionAmount": 50.00,
                                  "deductionPriority": 0,
                                  "startDate": "2026-01-01"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("Immutable Loan Renamed"));
        Assertions.assertEquals(originalPayment, paymentRow(loanId));

        mockMvc.perform(patch("/api/v1/employees/" + employeeId + "/obligations/" + loanId)
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Immutable Loan Renamed",
                                  "monthlyDeductionAmount": 40.00,
                                  "deductionPriority": 0,
                                  "startDate": "2026-01-01"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.monthlyDeductionAmount").value(40.00));
        Assertions.assertEquals(originalPayment, paymentRow(loanId));

        UUID obligationId = UUID.fromString(loanId);
        DataAccessException updateFailure = Assertions.assertThrows(DataAccessException.class, () ->
                jdbcTemplate.update(
                        "UPDATE employee_obligation_payments SET amount = 1.00 WHERE obligation_id = ?",
                        obligationId
                ));
        Assertions.assertTrue(
                updateFailure.getMostSpecificCause().getMessage().contains("Obligation payment records are immutable"));

        DataAccessException deleteFailure = Assertions.assertThrows(DataAccessException.class, () ->
                jdbcTemplate.update(
                        "DELETE FROM employee_obligation_payments WHERE obligation_id = ?",
                        obligationId
                ));
        Assertions.assertTrue(
                deleteFailure.getMostSpecificCause().getMessage().contains("Obligation payment records are immutable"));
        Assertions.assertEquals(originalPayment, paymentRow(loanId));

        mockMvc.perform(get("/api/v1/employees/" + employeeId + "/obligations/" + loanId + "/payments")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.payments.length()").value(1))
                .andExpect(jsonPath("$.data.payments[0].amount").value(100.00))
                .andExpect(jsonPath("$.data.payments[0].paymentDate").value("2026-12-07"))
                .andExpect(jsonPath("$.data.payments[0].source").value("MANUAL"))
                .andExpect(jsonPath("$.data.payments[0].status").value("APPLIED"))
                .andExpect(jsonPath("$.data.payments[0].currency").value("EUR"))
                .andExpect(jsonPath("$.data.remainingBalance").value(400.00));
    }

    @Test
    void paymentCurrencyIsSnapshottedAndObligationCurrencyFreezes() throws Exception {
        String employeeId = createEmployee(UUID.randomUUID().toString().substring(0, 8));
        MvcResult created = mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "obligationType": "LOAN",
                                  "name": "Currency Loan",
                                  "originalAmount": 80.00,
                                  "currency": "eur",
                                  "monthlyDeductionAmount": 20.00,
                                  "deductionPriority": 0,
                                  "startDate": "2026-01-01"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currency").value("EUR"))
                .andReturn();
        UUID obligationId = UUID.fromString(idOf(created.getResponse().getContentAsString()));

        jdbcTemplate.update("UPDATE employee_obligations SET currency = 'USD' WHERE id = ?", obligationId);
        Assertions.assertEquals("USD", obligationCurrency(obligationId));

        jdbcTemplate.update("UPDATE employee_obligations SET currency = '12A' WHERE id = ?", obligationId);
        DataAccessException invalidCurrency = Assertions.assertThrows(DataAccessException.class, () ->
                jdbcTemplate.update("""
                        INSERT INTO employee_obligation_payments (
                            id, organization_id, employee_id, obligation_id, amount, payment_date,
                            source, status, currency, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, 10.00, DATE '2026-04-01', 'MANUAL', 'APPLIED', '12A', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                        """,
                        UUID.randomUUID(),
                        UUID.fromString(ORG_ID),
                        UUID.fromString(employeeId),
                        obligationId));
        Assertions.assertTrue(invalidCurrency.getMostSpecificCause().getMessage().toLowerCase()
                .contains("ck_employee_obligation_payments_currency"));

        jdbcTemplate.update("UPDATE employee_obligations SET currency = 'USD' WHERE id = ?", obligationId);
        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations/" + obligationId + "/payments")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "amount": 30.00, "paymentDate": "2026-04-02" }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currency").value("USD"))
                .andExpect(jsonPath("$.data.payments[0].currency").value("USD"))
                .andExpect(jsonPath("$.data.payments[0].amount").value(30.00));

        DataAccessException currencyUpdate = Assertions.assertThrows(DataAccessException.class, () ->
                jdbcTemplate.update("UPDATE employee_obligations SET currency = 'EUR' WHERE id = ?", obligationId));
        Assertions.assertTrue(currencyUpdate.getMostSpecificCause().getMessage()
                .contains("Currency cannot change after a payment"));
        Assertions.assertEquals("USD", obligationCurrency(obligationId));
        Assertions.assertEquals("USD", paymentRow(obligationId.toString()).get("currency"));
        Assertions.assertEquals(0, new BigDecimal("30.00").compareTo((BigDecimal) paymentRow(obligationId.toString()).get("amount")));

        mockMvc.perform(patch("/api/v1/employees/" + employeeId + "/obligations/" + obligationId)
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Currency Loan",
                                  "currency": "EUR",
                                  "monthlyDeductionAmount": 20.00,
                                  "deductionPriority": 0,
                                  "startDate": "2026-01-01"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Currency cannot change after a payment"));

        DataAccessException mismatchedPayment = Assertions.assertThrows(DataAccessException.class, () ->
                jdbcTemplate.update("""
                        INSERT INTO employee_obligation_payments (
                            id, organization_id, employee_id, obligation_id, amount, payment_date,
                            source, status, currency, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, 10.00, DATE '2026-04-03', 'MANUAL', 'APPLIED', 'EUR', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                        """,
                        UUID.randomUUID(),
                        UUID.fromString(ORG_ID),
                        UUID.fromString(employeeId),
                        obligationId));
        Assertions.assertTrue(mismatchedPayment.getMostSpecificCause().getMessage()
                .contains("Payment currency must match the obligation currency"));

        mockMvc.perform(get("/api/v1/employees/" + employeeId + "/obligations/" + obligationId + "/payments")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currency").value("USD"))
                .andExpect(jsonPath("$.data.remainingBalance").value(50.00))
                .andExpect(jsonPath("$.data.payments.length()").value(1))
                .andExpect(jsonPath("$.data.payments[0].currency").value("USD"))
                .andExpect(jsonPath("$.data.payments[0].amount").value(30.00))
                .andExpect(jsonPath("$.data.payments[0].paymentDate").value("2026-04-02"));
    }

    @Test
    void obligationChangesKeepAnAuditTrail() throws Exception {
        UUID legacyId = UUID.randomUUID();
        jdbcTemplate.update("""
                INSERT INTO audit_logs (
                    id, action, entity_type, entity_id, details, created_at, updated_at
                ) VALUES (?, 'OBLIGATION_CREATED', 'EmployeeObligation', ?, 'Created legacy loan', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """, legacyId, legacyId);

        String employeeId = createEmployee(UUID.randomUUID().toString().substring(0, 8));
        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "obligationType": "LOAN",
                                  "name": "Audit Too Large",
                                  "originalAmount": 10.00,
                                  "currency": "EUR",
                                  "monthlyDeductionAmount": 25.00,
                                  "startDate": "2026-01-01"
                                }
                                """))
                .andExpect(status().isBadRequest());
        Integer rejectedCreates = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM audit_logs WHERE details LIKE '%Audit Too Large%'",
                Integer.class
        );
        Assertions.assertEquals(0, rejectedCreates);

        MvcResult created = mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "obligationType": "LOAN",
                                  "name": "Audit Loan",
                                  "notes": "Opening note",
                                  "originalAmount": 200.00,
                                  "currency": "eur",
                                  "monthlyDeductionAmount": 40.00,
                                  "deductionPriority": 2,
                                  "startDate": "2026-02-01",
                                  "endDate": "2026-08-01"
                                }
                                """))
                .andExpect(status().isOk())
                .andReturn();
        UUID obligationId = UUID.fromString(idOf(created.getResponse().getContentAsString()));
        Assertions.assertEquals(UUID.fromString(ADMIN_USER), owner(obligationId, "created_by"));
        Assertions.assertNull(owner(obligationId, "updated_by"));

        JsonNode createdAudit = auditDetails(obligationId, "OBLIGATION_CREATED");
        assertAuditSubject(createdAudit, employeeId, obligationId);
        Assertions.assertEquals("LOAN", createdAudit.get("obligationType").asText());
        Assertions.assertEquals("Audit Loan", createdAudit.get("name").asText());
        assertMoney(createdAudit.get("originalAmount"), "200.00");
        Assertions.assertEquals("EUR", createdAudit.get("currency").asText());
        assertMoney(createdAudit.get("monthlyDeductionAmount"), "40.00");
        Assertions.assertEquals("2026-02-01", createdAudit.get("startDate").asText());
        Assertions.assertEquals("2026-08-01", createdAudit.get("endDate").asText());
        Assertions.assertEquals(2, createdAudit.get("deductionPriority").asInt());
        Assertions.assertEquals("ACTIVE", createdAudit.get("status").asText());
        Assertions.assertFalse(createdAudit.toString().contains("@"));

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations/" + obligationId + "/payments")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "amount": 500.00, "paymentDate": "2026-02-02" }
                                """))
                .andExpect(status().isBadRequest());
        Assertions.assertEquals(0, auditCount(obligationId, "OBLIGATION_PAYMENT_RECORDED"));

        mockMvc.perform(patch("/api/v1/employees/" + employeeId + "/obligations/" + obligationId)
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Audit Loan Revised",
                                  "notes": "Revised note",
                                  "monthlyDeductionAmount": 50.00,
                                  "deductionPriority": 1,
                                  "startDate": "2026-03-01",
                                  "endDate": "2026-09-01"
                                }
                                """))
                .andExpect(status().isOk());
        Assertions.assertEquals(UUID.fromString(ADMIN_USER), owner(obligationId, "updated_by"));
        JsonNode changes = auditDetails(obligationId, "OBLIGATION_UPDATED").get("changes");
        Assertions.assertEquals("Audit Loan", changes.get("name").get("before").asText());
        Assertions.assertEquals("Audit Loan Revised", changes.get("name").get("after").asText());
        Assertions.assertEquals("Opening note", changes.get("notes").get("before").asText());
        Assertions.assertEquals("Revised note", changes.get("notes").get("after").asText());
        assertMoney(changes.get("monthlyDeductionAmount").get("before"), "40.00");
        assertMoney(changes.get("monthlyDeductionAmount").get("after"), "50.00");
        Assertions.assertEquals("2026-02-01", changes.get("startDate").get("before").asText());
        Assertions.assertEquals("2026-03-01", changes.get("startDate").get("after").asText());
        Assertions.assertEquals("2026-08-01", changes.get("endDate").get("before").asText());
        Assertions.assertEquals("2026-09-01", changes.get("endDate").get("after").asText());
        Assertions.assertEquals(2, changes.get("deductionPriority").get("before").asInt());
        Assertions.assertEquals(1, changes.get("deductionPriority").get("after").asInt());

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations/" + obligationId + "/payments")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "amount": 40.00, "paymentDate": "2026-03-15" }
                                """))
                .andExpect(status().isOk());
        UUID paymentId = jdbcTemplate.queryForObject(
                "SELECT id FROM employee_obligation_payments WHERE obligation_id = ?",
                UUID.class,
                obligationId
        );
        Map<String, Object> paymentRow = jdbcTemplate.queryForMap(
                "SELECT created_by, updated_by, amount, currency FROM employee_obligation_payments WHERE id = ?",
                paymentId
        );
        Assertions.assertEquals(UUID.fromString(ADMIN_USER), paymentRow.get("created_by"));
        Assertions.assertNull(paymentRow.get("updated_by"));
        assertMoney(new BigDecimal(paymentRow.get("amount").toString()), "40.00");
        Assertions.assertEquals("EUR", paymentRow.get("currency"));

        JsonNode paymentAudit = auditDetails(obligationId, "OBLIGATION_PAYMENT_RECORDED");
        assertAuditSubject(paymentAudit, employeeId, obligationId);
        Assertions.assertEquals(paymentId.toString(), paymentAudit.get("paymentId").asText());
        Assertions.assertEquals("2026-03-15", paymentAudit.get("paymentDate").asText());
        assertMoney(paymentAudit.get("amount"), "40.00");
        Assertions.assertEquals("EUR", paymentAudit.get("currency").asText());
        Assertions.assertEquals("MANUAL", paymentAudit.get("source").asText());
        Assertions.assertEquals("APPLIED", paymentAudit.get("status").asText());
        assertMoney(paymentAudit.get("remainingBalanceBefore"), "200.00");
        assertMoney(paymentAudit.get("remainingBalanceAfter"), "160.00");

        mockMvc.perform(patch("/api/v1/employees/" + employeeId + "/obligations/" + obligationId)
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Audit Loan Revised",
                                  "currency": "USD",
                                  "monthlyDeductionAmount": 50.00,
                                  "deductionPriority": 1,
                                  "startDate": "2026-03-01",
                                  "endDate": "2026-09-01"
                                }
                                """))
                .andExpect(status().isBadRequest());
        Assertions.assertEquals(1, auditCount(obligationId, "OBLIGATION_UPDATED"));

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations/" + obligationId + "/pause")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk());
        JsonNode paused = auditDetails(obligationId, "OBLIGATION_PAUSED");
        assertAuditSubject(paused, employeeId, obligationId);
        Assertions.assertEquals("ACTIVE", paused.get("previousStatus").asText());
        Assertions.assertEquals("PAUSED", paused.get("newStatus").asText());

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations/" + obligationId + "/resume")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk());
        JsonNode resumed = auditDetails(obligationId, "OBLIGATION_RESUMED");
        assertAuditSubject(resumed, employeeId, obligationId);
        Assertions.assertEquals("PAUSED", resumed.get("previousStatus").asText());
        Assertions.assertEquals("ACTIVE", resumed.get("newStatus").asText());

        mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations/" + obligationId + "/cancel")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "reason": "Left before repayment" }
                                """))
                .andExpect(status().isOk());
        JsonNode cancelled = auditDetails(obligationId, "OBLIGATION_CANCELLED");
        assertAuditSubject(cancelled, employeeId, obligationId);
        Assertions.assertEquals("ACTIVE", cancelled.get("previousStatus").asText());
        Assertions.assertEquals("CANCELLED", cancelled.get("newStatus").asText());
        Assertions.assertEquals("Left before repayment", cancelled.get("cancellationReason").asText());
        assertMoney(cancelled.get("remainingBalance"), "160.00");
        assertMoney(cancelled.get("originalAmount"), "200.00");
        Assertions.assertEquals("EUR", cancelled.get("currency").asText());

        String legacy = jdbcTemplate.queryForObject(
                "SELECT details FROM audit_logs WHERE id = ?",
                String.class,
                legacyId
        );
        Assertions.assertEquals("Created legacy loan", legacy);
    }

    @Test
    void concurrentManualPaymentsCannotOverpay() throws Exception {
        String employeeId = createEmployee(UUID.randomUUID().toString().substring(0, 8));
        MvcResult created = mockMvc.perform(post("/api/v1/employees/" + employeeId + "/obligations")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "obligationType": "LOAN",
                                  "name": "Race Loan",
                                  "originalAmount": 100.00,
                                  "currency": "EUR",
                                  "monthlyDeductionAmount": 100.00,
                                  "startDate": "2026-01-01"
                                }
                                """))
                .andExpect(status().isOk())
                .andReturn();
        UUID obligationId = UUID.fromString(idOf(created.getResponse().getContentAsString()));
        UUID employeeUuid = UUID.fromString(employeeId);
        UserPrincipal principal = new UserPrincipal(
                UUID.fromString(ADMIN_USER),
                "admin@workfora.com",
                "x",
                true,
                UUID.fromString("66666666-6666-6666-6666-666666666661"),
                UUID.fromString(ORG_ID),
                List.of()
        );
        var authentication = new UsernamePasswordAuthenticationToken(principal, null, List.of());
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger accepted = new AtomicInteger();
        AtomicInteger rejected = new AtomicInteger();
        for (int i = 0; i < 2; i++) {
            pool.submit(() -> {
                SecurityContextHolder.getContext().setAuthentication(authentication);
                ready.countDown();
                try {
                    if (!start.await(10, TimeUnit.SECONDS)) return;
                    obligationService.recordPayment(
                            employeeUuid,
                            obligationId,
                            new ManualPaymentRequest(new BigDecimal("80.00"), LocalDate.parse("2026-06-01"))
                    );
                    accepted.incrementAndGet();
                } catch (BusinessException ex) {
                    rejected.incrementAndGet();
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                } finally {
                    SecurityContextHolder.clearContext();
                }
            });
        }
        Assertions.assertTrue(ready.await(10, TimeUnit.SECONDS));
        start.countDown();
        pool.shutdown();
        Assertions.assertTrue(pool.awaitTermination(20, TimeUnit.SECONDS));
        Assertions.assertEquals(1, accepted.get());
        Assertions.assertEquals(1, rejected.get());
        mockMvc.perform(get("/api/v1/employees/" + employeeId + "/obligations/" + obligationId + "/payments")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.remainingBalance").value(20.00))
                .andExpect(jsonPath("$.data.payments.length()").value(1));
    }

    @Test
    void obligationsStayInsideTheOrganizationAndTheGrantedRoles() throws Exception {
        mockMvc.perform(get("/api/v1/employees/66666666-6666-6666-6666-666666666661/obligations"))
                .andExpect(status().isUnauthorized());

        String managerToken = login("manager@workfora.com");
        mockMvc.perform(get("/api/v1/employees/66666666-6666-6666-6666-666666666661/obligations")
                        .header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isForbidden());

        String employeeToken = login("employee@workfora.com");
        mockMvc.perform(get("/api/v1/employees/66666666-6666-6666-6666-666666666663/obligations")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isForbidden());

        String officerToken = login(insertUser("officer", "b0000000-0000-0000-0000-000000000003"));
        mockMvc.perform(get("/api/v1/employees/66666666-6666-6666-6666-666666666661/obligations")
                        .header("Authorization", "Bearer " + officerToken))
                .andExpect(status().isForbidden());

        String orgAdminToken = login(insertUser("orgadmin", "b0000000-0000-0000-0000-000000000006"));
        mockMvc.perform(post("/api/v1/employees/66666666-6666-6666-6666-666666666661/obligations")
                        .header("Authorization", "Bearer " + orgAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "obligationType": "LOAN",
                                  "name": "Should Fail",
                                  "originalAmount": 10.00,
                                  "currency": "EUR",
                                  "monthlyDeductionAmount": 10.00,
                                  "startDate": "2026-01-01"
                                }
                                """))
                .andExpect(status().isForbidden());

        Integer restricted = jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM role_permissions rp
                JOIN roles r ON r.id = rp.role_id
                JOIN permissions p ON p.id = rp.permission_id
                WHERE r.code IN ('HR_OFFICER', 'DEPT_MANAGER', 'EMPLOYEE', 'ORG_ADMIN')
                  AND p.code IN ('employee:obligation:read', 'employee:obligation:write')
                """, Integer.class);
        Assertions.assertEquals(0, restricted);

        Integer granted = jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM role_permissions rp
                JOIN roles r ON r.id = rp.role_id
                JOIN permissions p ON p.id = rp.permission_id
                WHERE r.code IN ('SUPER_ADMIN', 'HR_ADMIN')
                  AND p.code IN ('employee:obligation:read', 'employee:obligation:write')
                """, Integer.class);
        Assertions.assertEquals(4, granted);

        mockMvc.perform(get("/api/v1/employees/00000000-0000-0000-0000-000000000099/obligations")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isNotFound());

        UUID otherOrgId = UUID.randomUUID();
        UUID otherEmployeeId = UUID.randomUUID();
        jdbcTemplate.update("""
                INSERT INTO organizations (
                    id, name, slug, timezone, default_currency, working_days, work_start_time, work_end_time, created_at, updated_at
                ) VALUES (?, 'Other Org', ?, 'UTC', 'USD', 'MON,TUE,WED,THU,FRI', '09:00', '17:00', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """, otherOrgId, "ob-" + otherOrgId.toString().substring(0, 8));
        jdbcTemplate.update("""
                INSERT INTO employees (
                    id, organization_id, employee_number, first_name, last_name, work_email, status, created_at, updated_at
                ) VALUES (?, ?, ?, 'Other', 'Person', ?, 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """, otherEmployeeId, otherOrgId, "EMP-" + otherOrgId.toString().substring(0, 8), "ob-" + otherEmployeeId + "@example.com");
        mockMvc.perform(get("/api/v1/employees/" + otherEmployeeId + "/obligations")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isNotFound());
    }

    private JsonNode auditDetails(UUID obligationId, String action) throws Exception {
        Map<String, Object> row = jdbcTemplate.queryForMap(
                "SELECT actor_user_id, created_at, entity_id, details FROM audit_logs WHERE entity_id = ? AND action = ?",
                obligationId,
                action
        );
        Assertions.assertEquals(UUID.fromString(ADMIN_USER), row.get("actor_user_id"));
        Assertions.assertNotNull(row.get("created_at"));
        Assertions.assertEquals(obligationId, row.get("entity_id"));
        return new ObjectMapper().readTree((String) row.get("details"));
    }

    private void assertAuditSubject(JsonNode details, String employeeId, UUID obligationId) {
        Assertions.assertEquals(ORG_ID, details.get("organizationId").asText());
        Assertions.assertEquals(employeeId, details.get("employeeId").asText());
        Assertions.assertEquals(obligationId.toString(), details.get("obligationId").asText());
    }

    private static void assertMoney(JsonNode amount, String expected) {
        Assertions.assertEquals(0, new BigDecimal(expected).compareTo(amount.decimalValue()));
    }

    private static void assertMoney(BigDecimal amount, String expected) {
        Assertions.assertEquals(0, new BigDecimal(expected).compareTo(amount));
    }

    private int auditCount(UUID obligationId, String action) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM audit_logs WHERE entity_id = ? AND action = ?",
                Integer.class,
                obligationId,
                action
        );
        return count == null ? 0 : count;
    }

    private UUID owner(UUID obligationId, String column) {
        return jdbcTemplate.queryForObject(
                "SELECT " + column + " FROM employee_obligations WHERE id = ?",
                UUID.class,
                obligationId
        );
    }

    private String obligationCurrency(UUID obligationId) {
        return jdbcTemplate.queryForObject(
                "SELECT currency FROM employee_obligations WHERE id = ?",
                String.class,
                obligationId
        );
    }

    private Map<String, Object> paymentRow(String obligationId) {
        return jdbcTemplate.queryForMap("""
                SELECT amount, currency, payment_date, source, status, obligation_id, employee_id,
                       organization_id, payroll_period_id, payslip_id
                FROM employee_obligation_payments
                WHERE obligation_id = ?
                """, UUID.fromString(obligationId));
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
        jdbcTemplate.update("INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)", userId, UUID.fromString(roleId));
        return email;
    }

    private String createEmployee(String suffix) throws Exception {
        MvcResult created = mockMvc.perform(post("/api/v1/employees")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "employeeNumber": "EMP-%s",
                                  "firstName": "Obligation",
                                  "lastName": "Tester",
                                  "workEmail": "ob-%s@workfora.test",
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
