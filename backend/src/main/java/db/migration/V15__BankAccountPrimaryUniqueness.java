package db.migration;

import java.sql.Statement;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;

/**
 * One active primary bank account per employee on PostgreSQL.
 * H2 rejects partial unique indexes, so the service enforces the same rule there.
 */
public class V15__BankAccountPrimaryUniqueness extends BaseJavaMigration {

    @Override
    public void migrate(Context context) throws Exception {
        String product = context.getConnection().getMetaData().getDatabaseProductName();
        if (product == null || !product.toLowerCase().contains("postgresql")) {
            return;
        }
        try (Statement statement = context.getConnection().createStatement()) {
            statement.execute("""
                    CREATE UNIQUE INDEX uq_employee_bank_accounts_one_primary
                        ON employee_bank_accounts(employee_id)
                        WHERE primary_account = TRUE AND archived = FALSE
                    """);
        }
    }
}
