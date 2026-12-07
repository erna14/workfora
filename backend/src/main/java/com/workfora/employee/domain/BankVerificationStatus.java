package com.workfora.employee.domain;

/**
 * Manual confirmation by a person with employee:bank:write.
 * VERIFIED means that person checked the details. It does not mean a bank confirmed the account.
 */
public enum BankVerificationStatus {
    UNVERIFIED,
    VERIFIED
}
