package com.workfora.employee;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.ObjectWriter;
import com.workfora.audit.AuditService;
import com.workfora.common.exception.BusinessException;
import com.workfora.common.exception.ResourceNotFoundException;
import com.workfora.employee.domain.Employee;
import com.workfora.employee.domain.EmployeeObligation;
import com.workfora.employee.domain.EmployeeObligationPayment;
import com.workfora.employee.domain.ObligationPaymentSource;
import com.workfora.employee.domain.ObligationPaymentStatus;
import com.workfora.employee.domain.ObligationStatus;
import com.workfora.employee.domain.ObligationType;
import com.workfora.employee.dto.ObligationDtos.CancelObligationRequest;
import com.workfora.employee.dto.ObligationDtos.ManualPaymentRequest;
import com.workfora.employee.dto.ObligationDtos.ObligationCreateRequest;
import com.workfora.employee.dto.ObligationDtos.ObligationPaymentHistoryResponse;
import com.workfora.employee.dto.ObligationDtos.ObligationPaymentResponse;
import com.workfora.employee.dto.ObligationDtos.ObligationResponse;
import com.workfora.employee.dto.ObligationDtos.ObligationUpdateRequest;
import com.workfora.employee.repository.EmployeeObligationPaymentRepository;
import com.workfora.employee.repository.EmployeeObligationRepository;
import com.workfora.employee.repository.EmployeeRepository;
import com.workfora.security.SecurityUtils;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.Currency;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EmployeeObligationService {

    private final EmployeeRepository employeeRepository;
    private final EmployeeObligationRepository obligationRepository;
    private final EmployeeObligationPaymentRepository paymentRepository;
    private final AuditService auditService;
    private final ObjectWriter auditWriter;

    public EmployeeObligationService(
            EmployeeRepository employeeRepository,
            EmployeeObligationRepository obligationRepository,
            EmployeeObligationPaymentRepository paymentRepository,
            AuditService auditService,
            ObjectMapper objectMapper
    ) {
        this.employeeRepository = employeeRepository;
        this.obligationRepository = obligationRepository;
        this.paymentRepository = paymentRepository;
        this.auditService = auditService;
        this.auditWriter = objectMapper.copy()
                .setSerializationInclusion(JsonInclude.Include.ALWAYS)
                .writer();
    }

    @Transactional(readOnly = true)
    public List<ObligationResponse> list(UUID employeeId) {
        Employee employee = requireEmployee(employeeId);
        return obligationRepository.findByOrganizationIdAndEmployeeId(employee.getOrganizationId(), employeeId)
                .stream()
                .sorted(Comparator
                        .comparingInt((EmployeeObligation obligation) -> statusRank(obligation.getStatus()))
                        .thenComparing(EmployeeObligation::getDeductionPriority)
                        .thenComparing(EmployeeObligation::getName))
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public ObligationResponse create(UUID employeeId, ObligationCreateRequest request) {
        Employee employee = requireEmployee(employeeId);
        BigDecimal original = money(request.originalAmount());
        BigDecimal monthly = money(request.monthlyDeductionAmount());
        requireMonthlyWithinOriginal(monthly, original);
        LocalDate endDate = requireDates(request.startDate(), request.endDate());
        String currency = requireCurrency(request.currency());

        EmployeeObligation obligation = new EmployeeObligation();
        obligation.setOrganizationId(employee.getOrganizationId());
        obligation.setEmployeeId(employeeId);
        obligation.setObligationType(request.obligationType());
        obligation.setName(request.name().trim());
        obligation.setNotes(blankToNull(request.notes()));
        obligation.setOriginalAmount(original);
        obligation.setRemainingBalance(original);
        obligation.setCurrency(currency);
        obligation.setMonthlyDeductionAmount(monthly);
        obligation.setDeductionPriority(request.deductionPriority() == null ? 0 : request.deductionPriority());
        obligation.setStartDate(request.startDate());
        obligation.setEndDate(endDate);
        obligation.setStatus(ObligationStatus.ACTIVE);
        obligation.setCreatedBy(SecurityUtils.requireUserId());
        EmployeeObligation saved = obligationRepository.save(obligation);
        audit("OBLIGATION_CREATED", saved, creationDetails(saved));
        return toResponse(saved);
    }

    @Transactional
    public ObligationResponse update(UUID employeeId, UUID obligationId, ObligationUpdateRequest request) {
        Employee employee = requireEmployee(employeeId);
        EmployeeObligation obligation = requireForUpdate(employee, obligationId);
        requireOpen(obligation, "Paid and cancelled obligations cannot be edited");
        ObligationSnapshot before = ObligationSnapshot.capture(obligation);
        BigDecimal monthly = money(request.monthlyDeductionAmount());
        LocalDate endDate = requireDates(request.startDate(), request.endDate());
        boolean hasPayments = paymentRepository.countByObligationId(obligation.getId()) > 0;

        BigDecimal original = obligation.getOriginalAmount();
        if (request.originalAmount() != null) {
            BigDecimal requested = money(request.originalAmount());
            if (hasPayments && requested.compareTo(original) != 0) {
                throw new BusinessException("Original amount cannot change after a payment");
            }
            original = requested;
        }
        String currency = obligation.getCurrency();
        if (request.currency() != null && !request.currency().isBlank()) {
            String requested = requireCurrency(request.currency());
            if (hasPayments && !requested.equals(currency)) {
                throw new BusinessException("Currency cannot change after a payment");
            }
            currency = requested;
        }
        ObligationType type = obligation.getObligationType();
        if (request.obligationType() != null) {
            if (hasPayments && request.obligationType() != type) {
                throw new BusinessException("Obligation type cannot change after a payment");
            }
            type = request.obligationType();
        }
        requireMonthlyWithinOriginal(monthly, original);

        obligation.setName(request.name().trim());
        obligation.setNotes(blankToNull(request.notes()));
        obligation.setMonthlyDeductionAmount(monthly);
        obligation.setDeductionPriority(request.deductionPriority());
        obligation.setStartDate(request.startDate());
        obligation.setEndDate(endDate);
        obligation.setObligationType(type);
        obligation.setCurrency(currency);
        obligation.setOriginalAmount(original);
        if (!hasPayments) {
            obligation.setRemainingBalance(original);
        }
        obligation.setUpdatedBy(SecurityUtils.requireUserId());
        EmployeeObligation saved = obligationRepository.save(obligation);
        audit("OBLIGATION_UPDATED", saved, updateDetails(saved, before));
        return toResponse(saved);
    }

    @Transactional
    public ObligationResponse pause(UUID employeeId, UUID obligationId) {
        EmployeeObligation obligation = requireForUpdate(requireEmployee(employeeId), obligationId);
        if (obligation.getStatus() != ObligationStatus.ACTIVE) {
            throw new BusinessException("Only an active obligation can be paused");
        }
        ObligationStatus previous = obligation.getStatus();
        obligation.setStatus(ObligationStatus.PAUSED);
        obligation.setUpdatedBy(SecurityUtils.requireUserId());
        EmployeeObligation saved = obligationRepository.save(obligation);
        audit("OBLIGATION_PAUSED", saved, lifecycleDetails(saved, previous));
        return toResponse(saved);
    }

    @Transactional
    public ObligationResponse resume(UUID employeeId, UUID obligationId) {
        EmployeeObligation obligation = requireForUpdate(requireEmployee(employeeId), obligationId);
        if (obligation.getStatus() != ObligationStatus.PAUSED) {
            throw new BusinessException("Only a paused obligation can be resumed");
        }
        ObligationStatus previous = obligation.getStatus();
        obligation.setStatus(ObligationStatus.ACTIVE);
        obligation.setUpdatedBy(SecurityUtils.requireUserId());
        EmployeeObligation saved = obligationRepository.save(obligation);
        audit("OBLIGATION_RESUMED", saved, lifecycleDetails(saved, previous));
        return toResponse(saved);
    }

    @Transactional
    public ObligationResponse cancel(UUID employeeId, UUID obligationId, CancelObligationRequest request) {
        EmployeeObligation obligation = requireForUpdate(requireEmployee(employeeId), obligationId);
        if (obligation.getStatus() != ObligationStatus.ACTIVE && obligation.getStatus() != ObligationStatus.PAUSED) {
            throw new BusinessException("Only an active or paused obligation can be cancelled");
        }
        ObligationStatus previous = obligation.getStatus();
        obligation.setStatus(ObligationStatus.CANCELLED);
        obligation.setCancelledAt(Instant.now());
        obligation.setCancelledBy(SecurityUtils.requireUserId());
        obligation.setCancellationReason(request == null ? null : blankToNull(request.reason()));
        obligation.setUpdatedBy(SecurityUtils.requireUserId());
        EmployeeObligation saved = obligationRepository.save(obligation);
        audit("OBLIGATION_CANCELLED", saved, cancellationDetails(saved, previous));
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public ObligationPaymentHistoryResponse payments(UUID employeeId, UUID obligationId) {
        Employee employee = requireEmployee(employeeId);
        EmployeeObligation obligation = obligationRepository
                .findByIdAndOrganizationIdAndEmployeeId(obligationId, employee.getOrganizationId(), employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Obligation not found"));
        List<ObligationPaymentResponse> payments = paymentRepository
                .findByObligationIdAndOrganizationIdOrderByPaymentDateDescCreatedAtDesc(obligationId, employee.getOrganizationId())
                .stream()
                .map(payment -> new ObligationPaymentResponse(
                        payment.getId(),
                        payment.getAmount(),
                        payment.getCurrency(),
                        payment.getPaymentDate(),
                        payment.getSource(),
                        payment.getStatus()
                ))
                .toList();
        return new ObligationPaymentHistoryResponse(
                obligation.getId(),
                obligation.getRemainingBalance(),
                obligation.getCurrency(),
                obligation.getStatus(),
                payments
        );
    }

    @Transactional
    public ObligationPaymentHistoryResponse recordPayment(UUID employeeId, UUID obligationId, ManualPaymentRequest request) {
        Employee employee = requireEmployee(employeeId);
        EmployeeObligation obligation = requireForUpdate(employee, obligationId);
        if (obligation.getStatus() != ObligationStatus.ACTIVE) {
            throw new BusinessException("Manual payments are only accepted on active obligations");
        }
        BigDecimal amount = money(request.amount());
        BigDecimal remainingBefore = obligation.getRemainingBalance();
        if (amount.compareTo(remainingBefore) > 0) {
            throw new BusinessException("Payment cannot exceed the remaining balance");
        }
        BigDecimal remaining = remainingBefore.subtract(amount).setScale(2, RoundingMode.HALF_UP);
        EmployeeObligationPayment payment = new EmployeeObligationPayment();
        payment.setOrganizationId(obligation.getOrganizationId());
        payment.setEmployeeId(obligation.getEmployeeId());
        payment.setObligationId(obligation.getId());
        payment.setAmount(amount);
        payment.setCurrency(obligation.getCurrency());
        payment.setPaymentDate(request.paymentDate());
        payment.setSource(ObligationPaymentSource.MANUAL);
        payment.setPayrollPeriodId(null);
        payment.setPayslipId(null);
        payment.setStatus(ObligationPaymentStatus.APPLIED);
        payment.setCreatedBy(SecurityUtils.requireUserId());
        paymentRepository.saveAndFlush(payment);
        obligation.setRemainingBalance(remaining);
        if (remaining.signum() == 0) {
            obligation.setStatus(ObligationStatus.PAID);
        }
        obligationRepository.saveAndFlush(obligation);
        audit("OBLIGATION_PAYMENT_RECORDED", obligation, paymentDetails(payment, remainingBefore, remaining));
        return payments(employeeId, obligationId);
    }

    private Employee requireEmployee(UUID employeeId) {
        return employeeRepository.findByIdAndOrganizationId(employeeId, SecurityUtils.requireOrganizationId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
    }

    private EmployeeObligation requireForUpdate(Employee employee, UUID obligationId) {
        return obligationRepository
                .findForUpdate(obligationId, employee.getOrganizationId(), employee.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Obligation not found"));
    }

    private ObligationResponse toResponse(EmployeeObligation obligation) {
        return new ObligationResponse(
                obligation.getId(),
                obligation.getEmployeeId(),
                obligation.getObligationType(),
                obligation.getName(),
                obligation.getNotes(),
                obligation.getOriginalAmount(),
                obligation.getRemainingBalance(),
                obligation.getCurrency(),
                obligation.getMonthlyDeductionAmount(),
                obligation.getDeductionPriority(),
                obligation.getStartDate(),
                obligation.getEndDate(),
                obligation.getStatus(),
                paymentRepository.countByObligationId(obligation.getId()) > 0,
                obligation.getCancelledAt(),
                obligation.getCancellationReason()
        );
    }

    private static void requireOpen(EmployeeObligation obligation, String message) {
        if (obligation.getStatus() == ObligationStatus.PAID || obligation.getStatus() == ObligationStatus.CANCELLED) {
            throw new BusinessException(message);
        }
    }

    private static void requireMonthlyWithinOriginal(BigDecimal monthly, BigDecimal original) {
        if (monthly.compareTo(original) > 0) {
            throw new BusinessException("Monthly deduction cannot exceed the original amount");
        }
    }

    private static LocalDate requireDates(LocalDate startDate, LocalDate endDate) {
        if (endDate != null && endDate.isBefore(startDate)) {
            throw new BusinessException("End date must be on or after the start date");
        }
        return endDate;
    }

    static String requireCurrency(String raw) {
        String code = raw == null ? "" : raw.trim().toUpperCase();
        if (!code.matches("[A-Z]{3}")) {
            throw new BusinessException("Currency must be a 3-letter ISO code");
        }
        try {
            Currency.getInstance(code);
        } catch (IllegalArgumentException ex) {
            throw new BusinessException("Currency must be a 3-letter ISO code");
        }
        return code;
    }

    private static BigDecimal money(BigDecimal amount) {
        return amount.setScale(2, RoundingMode.HALF_UP);
    }

    private static String blankToNull(String value) {
        if (value == null || value.isBlank()) return null;
        return value.trim();
    }

    private void audit(String action, EmployeeObligation obligation, Map<String, Object> details) {
        auditService.log(action, "EmployeeObligation", obligation.getId(), auditJson(details));
    }

    private Map<String, Object> creationDetails(EmployeeObligation obligation) {
        Map<String, Object> details = identity(obligation);
        details.put("obligationType", obligation.getObligationType());
        details.put("name", obligation.getName());
        details.put("originalAmount", obligation.getOriginalAmount());
        details.put("currency", obligation.getCurrency());
        details.put("monthlyDeductionAmount", obligation.getMonthlyDeductionAmount());
        details.put("startDate", obligation.getStartDate());
        details.put("endDate", obligation.getEndDate());
        details.put("deductionPriority", obligation.getDeductionPriority());
        details.put("status", obligation.getStatus());
        return details;
    }

    private Map<String, Object> updateDetails(EmployeeObligation obligation, ObligationSnapshot before) {
        Map<String, Object> details = identity(obligation);
        Map<String, Object> changes = new LinkedHashMap<>();
        putChange(changes, "name", before.name(), obligation.getName());
        putChange(changes, "notes", before.notes(), obligation.getNotes());
        putChange(changes, "monthlyDeductionAmount", before.monthlyDeductionAmount(), obligation.getMonthlyDeductionAmount());
        putChange(changes, "startDate", before.startDate(), obligation.getStartDate());
        putChange(changes, "endDate", before.endDate(), obligation.getEndDate());
        putChange(changes, "deductionPriority", before.deductionPriority(), obligation.getDeductionPriority());
        putChange(changes, "obligationType", before.obligationType(), obligation.getObligationType());
        putChange(changes, "originalAmount", before.originalAmount(), obligation.getOriginalAmount());
        putChange(changes, "currency", before.currency(), obligation.getCurrency());
        putChange(changes, "remainingBalance", before.remainingBalance(), obligation.getRemainingBalance());
        details.put("changes", changes);
        return details;
    }

    private Map<String, Object> paymentDetails(
            EmployeeObligationPayment payment,
            BigDecimal remainingBefore,
            BigDecimal remainingAfter
    ) {
        Map<String, Object> details = new LinkedHashMap<>();
        details.put("organizationId", payment.getOrganizationId());
        details.put("employeeId", payment.getEmployeeId());
        details.put("obligationId", payment.getObligationId());
        details.put("paymentId", payment.getId());
        details.put("paymentDate", payment.getPaymentDate());
        details.put("amount", payment.getAmount());
        details.put("currency", payment.getCurrency());
        details.put("source", payment.getSource());
        details.put("status", payment.getStatus());
        details.put("remainingBalanceBefore", remainingBefore);
        details.put("remainingBalanceAfter", remainingAfter);
        return details;
    }

    private Map<String, Object> lifecycleDetails(EmployeeObligation obligation, ObligationStatus previous) {
        Map<String, Object> details = identity(obligation);
        details.put("previousStatus", previous);
        details.put("newStatus", obligation.getStatus());
        return details;
    }

    private Map<String, Object> cancellationDetails(EmployeeObligation obligation, ObligationStatus previous) {
        Map<String, Object> details = lifecycleDetails(obligation, previous);
        details.put("cancellationReason", obligation.getCancellationReason());
        details.put("remainingBalance", obligation.getRemainingBalance());
        details.put("originalAmount", obligation.getOriginalAmount());
        details.put("currency", obligation.getCurrency());
        return details;
    }

    private static Map<String, Object> identity(EmployeeObligation obligation) {
        Map<String, Object> details = new LinkedHashMap<>();
        details.put("organizationId", obligation.getOrganizationId());
        details.put("employeeId", obligation.getEmployeeId());
        details.put("obligationId", obligation.getId());
        return details;
    }

    private static void putChange(Map<String, Object> changes, String field, Object before, Object after) {
        if (sameValue(before, after)) {
            return;
        }
        Map<String, Object> pair = new LinkedHashMap<>();
        pair.put("before", before);
        pair.put("after", after);
        changes.put(field, pair);
    }

    private static boolean sameValue(Object before, Object after) {
        if (before instanceof BigDecimal left && after instanceof BigDecimal right) {
            return left.compareTo(right) == 0;
        }
        return Objects.equals(before, after);
    }

    private String auditJson(Map<String, Object> details) {
        try {
            return auditWriter.writeValueAsString(details);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Could not write obligation audit details", ex);
        }
    }

    private record ObligationSnapshot(
            String name,
            String notes,
            BigDecimal monthlyDeductionAmount,
            LocalDate startDate,
            LocalDate endDate,
            int deductionPriority,
            ObligationType obligationType,
            BigDecimal originalAmount,
            String currency,
            BigDecimal remainingBalance
    ) {
        private static ObligationSnapshot capture(EmployeeObligation obligation) {
            return new ObligationSnapshot(
                    obligation.getName(),
                    obligation.getNotes(),
                    obligation.getMonthlyDeductionAmount(),
                    obligation.getStartDate(),
                    obligation.getEndDate(),
                    obligation.getDeductionPriority(),
                    obligation.getObligationType(),
                    obligation.getOriginalAmount(),
                    obligation.getCurrency(),
                    obligation.getRemainingBalance()
            );
        }
    }

    private static int statusRank(ObligationStatus status) {
        return switch (status) {
            case ACTIVE -> 0;
            case PAUSED -> 1;
            case PAID -> 2;
            case CANCELLED -> 3;
        };
    }
}
