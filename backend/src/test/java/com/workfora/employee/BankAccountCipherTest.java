package com.workfora.employee;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class BankAccountCipherTest {

    private static final String KEY = "bG9jYWwtZGV2LWJhbmstYWNjb3VudC1rZXkhITMyYiE=";
    private static final String NUMBER = "BA391111222233334444";

    @Test
    void encryptsWithoutStoringTheNumber() {
        BankAccountCipher cipher = new BankAccountCipher(KEY);
        String first = cipher.encrypt(NUMBER);
        String second = cipher.encrypt(NUMBER);

        assertTrue(first.startsWith("v1:"));
        assertFalse(first.contains(NUMBER));
        assertNotEquals(first, second);
        assertEquals(NUMBER, cipher.decrypt(first));
        assertEquals(NUMBER, cipher.decrypt(second));
    }
}
