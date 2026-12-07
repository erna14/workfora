package com.workfora.employee;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import org.junit.jupiter.api.Test;

class BankAccountMaskTest {

    @Test
    void masksLongAccountNumbersAndKeepsOnlyTheEndsVisible() {
        String masked = BankAccountMask.mask("BA39 1111 2222 3333 4444");
        assertEquals("BA39 **** **** **** 4444", masked);
        assertFalse(masked.contains("111122223333"));
        assertFalse(masked.contains("BA391111222233334444"));
    }

    @Test
    void masksShortNumbersWithoutRevealingTheStart() {
        assertEquals("**** 6789", BankAccountMask.mask("123456789"));
        assertEquals("****", BankAccountMask.mask("1234"));
    }
}
