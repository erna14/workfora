package com.workfora.employee;

import java.util.List;
import java.util.Map;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class LegacyBankAccountEncryptor implements ApplicationRunner {

    private final JdbcTemplate jdbcTemplate;
    private final BankAccountCipher cipher;

    public LegacyBankAccountEncryptor(JdbcTemplate jdbcTemplate, BankAccountCipher cipher) {
        this.jdbcTemplate = jdbcTemplate;
        this.cipher = cipher;
    }

    @Override
    public void run(ApplicationArguments args) {
        encryptStoredPlaintext();
    }

    public void encryptStoredPlaintext() {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT id, account_number FROM employee_bank_accounts"
        );
        for (Map<String, Object> row : rows) {
            String stored = (String) row.get("account_number");
            if (stored == null || cipher.isEncrypted(stored)) {
                continue;
            }
            jdbcTemplate.update(
                    "UPDATE employee_bank_accounts SET account_number = ? WHERE id = ?",
                    cipher.encrypt(stored),
                    row.get("id")
            );
        }
    }
}
