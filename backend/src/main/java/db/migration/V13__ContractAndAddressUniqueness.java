package db.migration;

import java.sql.Statement;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;

/**
 * Partial unique indexes are enforced on PostgreSQL. The local H2 profile
 * keeps the same rule in the service, because H2 rejects this index syntax.
 */
public class V13__ContractAndAddressUniqueness extends BaseJavaMigration {

    @Override
    public void migrate(Context context) throws Exception {
        String product = context.getConnection().getMetaData().getDatabaseProductName();
        if (product == null || !product.toLowerCase().contains("postgresql")) {
            return;
        }
        try (Statement statement = context.getConnection().createStatement()) {
            statement.execute("""
                    CREATE UNIQUE INDEX uq_employee_contracts_one_current
                        ON employee_contracts(employee_id)
                        WHERE status = 'CURRENT'
                    """);
            statement.execute("""
                    CREATE UNIQUE INDEX uq_employee_addresses_one_primary
                        ON employee_addresses(employee_id)
                        WHERE primary_address = TRUE
                    """);
        }
    }
}
