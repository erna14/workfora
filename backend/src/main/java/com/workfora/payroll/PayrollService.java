package com.workfora.payroll;

import com.workfora.common.exception.BusinessException;
import com.workfora.common.exception.ResourceNotFoundException;
import com.workfora.employee.domain.Employee;
import com.workfora.employee.repository.EmployeeRepository;
import com.workfora.payroll.domain.EmployeeSalary;
import com.workfora.payroll.domain.PayrollPeriod;
import com.workfora.payroll.domain.Payslip;
import com.workfora.payroll.domain.SalaryComponent;
import com.workfora.payroll.domain.SalaryStructure;
import com.workfora.payroll.dto.PayrollDtos.ComponentRequest;
import com.workfora.payroll.dto.PayrollDtos.ComponentResponse;
import com.workfora.payroll.dto.PayrollDtos.EmployeeSalaryRequest;
import com.workfora.payroll.dto.PayrollDtos.EmployeeSalaryResponse;
import com.workfora.payroll.dto.PayrollDtos.PeriodRequest;
import com.workfora.payroll.dto.PayrollDtos.PeriodResponse;
import com.workfora.payroll.dto.PayrollDtos.PayslipLineResponse;
import com.workfora.payroll.dto.PayrollDtos.PayslipResponse;
import com.workfora.payroll.dto.PayrollDtos.StructureRequest;
import com.workfora.payroll.dto.PayrollDtos.StructureResponse;
import com.workfora.payroll.repository.EmployeeSalaryRepository;
import com.workfora.payroll.repository.PayrollPeriodRepository;
import com.workfora.payroll.repository.PayslipLineRepository;
import com.workfora.payroll.repository.PayslipRepository;
import com.workfora.payroll.repository.SalaryComponentRepository;
import com.workfora.payroll.repository.SalaryStructureRepository;
import com.workfora.security.SecurityUtils;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PayrollService {

    private static final BigDecimal ONE_HUNDRED = new BigDecimal("100");

    private final SalaryStructureRepository structureRepository;
    private final SalaryComponentRepository componentRepository;
    private final EmployeeSalaryRepository employeeSalaryRepository;
    private final PayrollPeriodRepository periodRepository;
    private final PayslipRepository payslipRepository;
    private final PayslipLineRepository payslipLineRepository;
    private final PayrollCalculationService calculationService;
    private final EmployeeRepository employeeRepository;

    public PayrollService(
            SalaryStructureRepository structureRepository,
            SalaryComponentRepository componentRepository,
            EmployeeSalaryRepository employeeSalaryRepository,
            PayrollPeriodRepository periodRepository,
            PayslipRepository payslipRepository,
            PayslipLineRepository payslipLineRepository,
            PayrollCalculationService calculationService,
            EmployeeRepository employeeRepository
    ) {
        this.structureRepository = structureRepository;
        this.componentRepository = componentRepository;
        this.employeeSalaryRepository = employeeSalaryRepository;
        this.periodRepository = periodRepository;
        this.payslipRepository = payslipRepository;
        this.payslipLineRepository = payslipLineRepository;
        this.calculationService = calculationService;
        this.employeeRepository = employeeRepository;
    }

    @Transactional(readOnly = true)
    public Page<StructureResponse> listStructures(Pageable pageable) {
        return structureRepository.findByOrganizationId(SecurityUtils.requireOrganizationId(), pageable).map(this::toStructure);
    }

    @Transactional
    public StructureResponse createStructure(StructureRequest request) {
        SalaryStructure structure = new SalaryStructure();
        structure.setOrganizationId(SecurityUtils.requireOrganizationId());
        structure.setName(request.name().trim());
        structure.setCurrency(normalizeCurrency(request.currency()));
        structure.setDescription(blankToNull(request.description()));
        return toStructure(structureRepository.save(structure));
    }

    @Transactional
    public ComponentResponse addComponent(UUID structureId, ComponentRequest request) {
        requireStructure(structureId);
        String type = normalizeComponentType(request.componentType());
        if (request.amount() != null && request.percentage() != null) {
            throw new BusinessException("Provide either a fixed amount or a percentage, not both");
        }
        if (request.amount() == null && request.percentage() == null) {
            throw new BusinessException("A component needs a fixed amount or a percentage of basic salary");
        }
        if (request.amount() != null && request.amount().signum() < 0) {
            throw new BusinessException("Component amount cannot be negative");
        }
        if (request.percentage() != null && (request.percentage().signum() < 0 || request.percentage().compareTo(ONE_HUNDRED) > 0)) {
            throw new BusinessException("Percentage must be between 0 and 100");
        }
        if (request.sortOrder() < 0) {
            throw new BusinessException("Sort order cannot be negative");
        }
        SalaryComponent component = new SalaryComponent();
        component.setStructureId(structureId);
        component.setName(request.name().trim());
        component.setComponentType(type);
        component.setAmount(request.amount());
        component.setPercentage(request.percentage());
        component.setSortOrder(request.sortOrder());
        SalaryComponent saved = componentRepository.save(component);
        return new ComponentResponse(saved.getId(), saved.getName(), saved.getComponentType(), saved.getAmount(), saved.getPercentage(), saved.getSortOrder());
    }

    @Transactional(readOnly = true)
    public Page<EmployeeSalaryResponse> listSalaries(Pageable pageable) {
        return employeeSalaryRepository
                .findByEmployeeOrganizationId(SecurityUtils.requireOrganizationId(), pageable)
                .map(this::toSalary);
    }

    @Transactional
    public EmployeeSalaryResponse assignSalary(EmployeeSalaryRequest request) {
        UUID organizationId = SecurityUtils.requireOrganizationId();
        Employee employee = employeeRepository.findByIdAndOrganizationId(request.employeeId(), organizationId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        SalaryStructure structure = requireStructure(request.structureId());
        if (request.basicSalary().signum() < 0) {
            throw new BusinessException("Basic salary cannot be negative");
        }
        if (employeeSalaryRepository.existsByEmployeeIdAndEffectiveToIsNull(request.employeeId())) {
            throw new BusinessException(
                    "This employee already has an open salary assignment. The current API cannot close it, so a replacement cannot be created."
            );
        }
        EmployeeSalary salary = new EmployeeSalary();
        salary.setEmployeeId(employee.getId());
        salary.setStructureId(structure.getId());
        salary.setBasicSalary(request.basicSalary());
        salary.setEffectiveFrom(request.effectiveFrom());
        return toSalary(employeeSalaryRepository.save(salary));
    }

    @Transactional(readOnly = true)
    public Page<PeriodResponse> listPeriods(Pageable pageable) {
        return periodRepository.findByOrganizationId(SecurityUtils.requireOrganizationId(), pageable)
                .map(this::toPeriod);
    }

    @Transactional
    public PeriodResponse createPeriod(PeriodRequest request) {
        UUID organizationId = SecurityUtils.requireOrganizationId();
        if (request.endDate().isBefore(request.startDate())) {
            throw new BusinessException("Period end date must be on or after the start date");
        }
        boolean overlaps = periodRepository.findAllByOrganizationIdOrderByStartDateAsc(organizationId).stream()
                .anyMatch(existing -> overlaps(request.startDate(), request.endDate(), existing.getStartDate(), existing.getEndDate()));
        if (overlaps) {
            throw new BusinessException("This period overlaps an existing payroll period");
        }
        PayrollPeriod period = new PayrollPeriod();
        period.setOrganizationId(organizationId);
        period.setName(request.name().trim());
        period.setStartDate(request.startDate());
        period.setEndDate(request.endDate());
        period.setStatus("OPEN");
        return toPeriod(periodRepository.save(period));
    }

    @Transactional
    public List<PayslipResponse> process(UUID periodId) {
        requirePeriod(periodId);
        return calculationService.processPeriod(periodId).stream().map(this::toPayslip).toList();
    }

    @Transactional(readOnly = true)
    public Page<PayslipResponse> listPayslips(UUID periodId, Pageable pageable) {
        requirePeriod(periodId);
        return payslipRepository.findByPeriodId(periodId, pageable).map(this::toPayslip);
    }

    @Transactional(readOnly = true)
    public PayslipResponse getPayslip(UUID id) {
        Payslip payslip = payslipRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Payslip not found"));
        requirePeriod(payslip.getPeriodId());
        return toPayslip(payslip);
    }

    private SalaryStructure requireStructure(UUID id) {
        return structureRepository.findByIdAndOrganizationId(id, SecurityUtils.requireOrganizationId())
                .orElseThrow(() -> new ResourceNotFoundException("Salary structure not found"));
    }

    private PayrollPeriod requirePeriod(UUID id) {
        return periodRepository.findByIdAndOrganizationId(id, SecurityUtils.requireOrganizationId())
                .orElseThrow(() -> new ResourceNotFoundException("Payroll period not found"));
    }

    private StructureResponse toStructure(SalaryStructure structure) {
        List<ComponentResponse> components = componentRepository.findByStructureIdOrderBySortOrderAsc(structure.getId()).stream()
                .map(component -> new ComponentResponse(
                        component.getId(),
                        component.getName(),
                        component.getComponentType(),
                        component.getAmount(),
                        component.getPercentage(),
                        component.getSortOrder()
                ))
                .toList();
        return new StructureResponse(
                structure.getId(),
                structure.getName(),
                structure.getCurrency(),
                structure.getDescription(),
                structure.isActive(),
                components
        );
    }

    private EmployeeSalaryResponse toSalary(EmployeeSalary salary) {
        Employee employee = employeeRepository.findById(salary.getEmployeeId()).orElse(null);
        SalaryStructure structure = structureRepository.findById(salary.getStructureId()).orElse(null);
        String employeeName = employee == null ? null : (employee.getFirstName() + " " + employee.getLastName()).trim();
        return new EmployeeSalaryResponse(
                salary.getId(),
                salary.getEmployeeId(),
                salary.getStructureId(),
                salary.getBasicSalary(),
                salary.getEffectiveFrom(),
                salary.getEffectiveTo(),
                employeeName,
                employee == null ? null : employee.getEmployeeNumber(),
                structure == null ? null : structure.getName(),
                structure == null ? null : structure.getCurrency()
        );
    }

    private PeriodResponse toPeriod(PayrollPeriod period) {
        return new PeriodResponse(
                period.getId(),
                period.getName(),
                period.getStartDate(),
                period.getEndDate(),
                period.getStatus(),
                period.getProcessedAt()
        );
    }

    private PayslipResponse toPayslip(Payslip payslip) {
        List<PayslipLineResponse> lines = payslipLineRepository.findByPayslipId(payslip.getId()).stream()
                .map(line -> new PayslipLineResponse(line.getId(), line.getComponentName(), line.getComponentType(), line.getAmount()))
                .toList();
        return new PayslipResponse(
                payslip.getId(),
                payslip.getPeriodId(),
                payslip.getEmployeeId(),
                payslip.getGrossPay(),
                payslip.getTotalDeductions(),
                payslip.getNetPay(),
                payslip.getStatus(),
                lines
        );
    }

    private static boolean overlaps(LocalDate start, LocalDate end, LocalDate otherStart, LocalDate otherEnd) {
        return !start.isAfter(otherEnd) && !end.isBefore(otherStart);
    }

    private static String normalizeCurrency(String currency) {
        if (currency == null || currency.isBlank()) {
            return "USD";
        }
        return currency.trim().toUpperCase();
    }

    private static String normalizeComponentType(String componentType) {
        if (componentType == null) {
            throw new BusinessException("Component type must be EARNING or DEDUCTION");
        }
        String type = componentType.trim().toUpperCase();
        if (!"EARNING".equals(type) && !"DEDUCTION".equals(type)) {
            throw new BusinessException("Component type must be EARNING or DEDUCTION");
        }
        return type;
    }

    private static String blankToNull(String value) {
        if (value == null || value.isBlank()) return null;
        return value.trim();
    }
}
