package com.workfora.employee;

import com.workfora.audit.AuditService;
import com.workfora.common.exception.BusinessException;
import com.workfora.common.exception.ResourceNotFoundException;
import com.workfora.employee.domain.BankVerificationStatus;
import com.workfora.employee.domain.Employee;
import com.workfora.employee.domain.EmployeeBankAccount;
import com.workfora.employee.dto.BankAccountDtos.BankAccountCreateRequest;
import com.workfora.employee.dto.BankAccountDtos.BankAccountResponse;
import com.workfora.employee.dto.BankAccountDtos.BankAccountUpdateRequest;
import com.workfora.employee.repository.EmployeeBankAccountRepository;
import com.workfora.employee.repository.EmployeeRepository;
import com.workfora.security.SecurityUtils;
import java.time.Instant;
import java.util.Currency;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EmployeeBankAccountService {

    private final EmployeeRepository employeeRepository;
    private final EmployeeBankAccountRepository bankAccountRepository;
    private final AuditService auditService;
    private final BankAccountCipher cipher;

    public EmployeeBankAccountService(
            EmployeeRepository employeeRepository,
            EmployeeBankAccountRepository bankAccountRepository,
            AuditService auditService,
            BankAccountCipher cipher
    ) {
        this.employeeRepository = employeeRepository;
        this.bankAccountRepository = bankAccountRepository;
        this.auditService = auditService;
        this.cipher = cipher;
    }

    @Transactional(readOnly = true)
    public List<BankAccountResponse> list(UUID employeeId) {
        UUID organizationId = requireEmployee(employeeId).getOrganizationId();
        return bankAccountRepository
                .findByOrganizationIdAndEmployeeIdOrderByArchivedAscPrimaryAccountDescBankNameAsc(organizationId, employeeId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public BankAccountResponse create(UUID employeeId, BankAccountCreateRequest request) {
        Employee employee = requireEmployee(employeeId);
        String accountNumber = requireAccountNumber(request.accountNumber());
        String currency = requireCurrency(request.currency());
        if (request.primary()) {
            clearPrimary(employee.getOrganizationId(), employeeId, null);
        }
        EmployeeBankAccount account = new EmployeeBankAccount();
        account.setOrganizationId(employee.getOrganizationId());
        account.setEmployeeId(employeeId);
        account.setBankName(request.bankName().trim());
        account.setAccountHolder(request.accountHolder().trim());
        account.setAccountNumber(cipher.encrypt(accountNumber));
        account.setCurrency(currency);
        account.setPrimaryAccount(request.primary());
        account.setVerificationStatus(BankVerificationStatus.UNVERIFIED);
        account.setArchived(false);
        EmployeeBankAccount saved = bankAccountRepository.save(account);
        auditService.log("BANK_ACCOUNT_CREATED", "EmployeeBankAccount", saved.getId(), auditSummary("Created", saved));
        return toResponse(saved);
    }

    @Transactional
    public BankAccountResponse update(UUID employeeId, UUID accountId, BankAccountUpdateRequest request) {
        EmployeeBankAccount account = requireActiveAccount(employeeId, accountId);
        String currency = requireCurrency(request.currency());
        if (request.primary()) {
            clearPrimary(account.getOrganizationId(), employeeId, accountId);
        }
        account.setBankName(request.bankName().trim());
        account.setAccountHolder(request.accountHolder().trim());
        account.setCurrency(currency);
        account.setPrimaryAccount(request.primary());
        String nextNumber = optionalAccountNumber(request.accountNumber());
        if (nextNumber != null && !nextNumber.equals(plaintextNumber(account))) {
            account.setAccountNumber(cipher.encrypt(nextNumber));
            account.setVerificationStatus(BankVerificationStatus.UNVERIFIED);
            account.setVerifiedAt(null);
            account.setVerifiedBy(null);
        }
        EmployeeBankAccount saved = bankAccountRepository.save(account);
        auditService.log("BANK_ACCOUNT_UPDATED", "EmployeeBankAccount", saved.getId(), auditSummary("Updated", saved));
        return toResponse(saved);
    }

    @Transactional
    public BankAccountResponse setPrimary(UUID employeeId, UUID accountId) {
        EmployeeBankAccount account = requireActiveAccount(employeeId, accountId);
        clearPrimary(account.getOrganizationId(), employeeId, accountId);
        account.setPrimaryAccount(true);
        EmployeeBankAccount saved = bankAccountRepository.save(account);
        auditService.log("BANK_ACCOUNT_PRIMARY_SET", "EmployeeBankAccount", saved.getId(), auditSummary("Set primary", saved));
        return toResponse(saved);
    }

    @Transactional
    public BankAccountResponse verify(UUID employeeId, UUID accountId) {
        EmployeeBankAccount account = requireActiveAccount(employeeId, accountId);
        account.setVerificationStatus(BankVerificationStatus.VERIFIED);
        account.setVerifiedAt(Instant.now());
        account.setVerifiedBy(SecurityUtils.requireUserId());
        EmployeeBankAccount saved = bankAccountRepository.save(account);
        auditService.log(
                "BANK_ACCOUNT_VERIFIED",
                "EmployeeBankAccount",
                saved.getId(),
                auditSummary("Manually confirmed", saved)
        );
        return toResponse(saved);
    }

    @Transactional
    public BankAccountResponse archive(UUID employeeId, UUID accountId) {
        Employee employee = requireEmployee(employeeId);
        EmployeeBankAccount account = bankAccountRepository
                .findByIdAndOrganizationIdAndEmployeeId(accountId, employee.getOrganizationId(), employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank account not found"));
        if (account.isArchived()) {
            return toResponse(account);
        }
        account.setArchived(true);
        account.setArchivedAt(Instant.now());
        account.setPrimaryAccount(false);
        EmployeeBankAccount saved = bankAccountRepository.save(account);
        auditService.log("BANK_ACCOUNT_ARCHIVED", "EmployeeBankAccount", saved.getId(), auditSummary("Archived", saved));
        return toResponse(saved);
    }

    private void clearPrimary(UUID organizationId, UUID employeeId, UUID exceptId) {
        List<EmployeeBankAccount> toClear = bankAccountRepository
                .findByOrganizationIdAndEmployeeIdAndPrimaryAccountTrueAndArchivedFalse(organizationId, employeeId)
                .stream()
                .filter(existing -> exceptId == null || !exceptId.equals(existing.getId()))
                .toList();
        if (toClear.isEmpty()) return;
        toClear.forEach(existing -> existing.setPrimaryAccount(false));
        bankAccountRepository.saveAllAndFlush(toClear);
    }

    private EmployeeBankAccount requireActiveAccount(UUID employeeId, UUID accountId) {
        Employee employee = requireEmployee(employeeId);
        EmployeeBankAccount account = bankAccountRepository
                .findByIdAndOrganizationIdAndEmployeeId(accountId, employee.getOrganizationId(), employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank account not found"));
        if (account.isArchived()) {
            throw new BusinessException("Archived bank accounts cannot be changed");
        }
        return account;
    }

    private Employee requireEmployee(UUID employeeId) {
        return employeeRepository.findByIdAndOrganizationId(employeeId, SecurityUtils.requireOrganizationId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
    }

    private BankAccountResponse toResponse(EmployeeBankAccount account) {
        return new BankAccountResponse(
                account.getId(),
                account.getEmployeeId(),
                account.getBankName(),
                account.getAccountHolder(),
                BankAccountMask.mask(plaintextNumber(account)),
                account.getCurrency(),
                account.isPrimaryAccount(),
                account.getVerificationStatus(),
                account.getVerifiedAt(),
                account.isArchived()
        );
    }

    static String requireAccountNumber(String raw) {
        String normalized = BankAccountMask.normalize(raw);
        if (normalized.length() < 8 || normalized.length() > 34) {
            throw new BusinessException("Account number must be between 8 and 34 letters or numbers");
        }
        return normalized;
    }

    private static String optionalAccountNumber(String raw) {
        if (raw == null || raw.isBlank()) return null;
        return requireAccountNumber(raw);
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

    private String plaintextNumber(EmployeeBankAccount account) {
        return cipher.decrypt(account.getAccountNumber());
    }

    private String auditSummary(String action, EmployeeBankAccount account) {
        return action + " bank account ending " + BankAccountMask.last4(plaintextNumber(account))
                + " at " + account.getBankName();
    }
}
