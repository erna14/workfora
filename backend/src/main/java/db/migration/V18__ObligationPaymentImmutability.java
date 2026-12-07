package db.migration;

import java.sql.Statement;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;

/**
 * Obligation payments are append-only. PostgreSQL and H2 use different trigger
 * syntax, and the H2 test profile must reject direct updates and deletes too.
 */
public class V18__ObligationPaymentImmutability extends BaseJavaMigration {

    static final String IMMUTABLE_MESSAGE = "Obligation payment records are immutable";

    @Override
    public void migrate(Context context) throws Exception {
        String product = context.getConnection().getMetaData().getDatabaseProductName();
        String name = product == null ? "" : product.toLowerCase();
        try (Statement statement = context.getConnection().createStatement()) {
            if (name.contains("postgresql")) {
                statement.execute("""
                        CREATE FUNCTION employee_obligation_payments_immutable()
                        RETURNS trigger
                        LANGUAGE plpgsql
                        AS $fn$
                        BEGIN
                            RAISE EXCEPTION '%s';
                        END;
                        $fn$
                        """.formatted(IMMUTABLE_MESSAGE));
                statement.execute("""
                        CREATE TRIGGER trg_employee_obligation_payments_immutable
                            BEFORE UPDATE OR DELETE ON employee_obligation_payments
                            FOR EACH ROW
                            EXECUTE FUNCTION employee_obligation_payments_immutable()
                        """);
                return;
            }
            if (name.contains("h2")) {
                statement.execute("""
                        CREATE TRIGGER trg_employee_obligation_payments_immutable
                        BEFORE UPDATE, DELETE ON employee_obligation_payments
                        FOR EACH ROW AS $$
                        org.h2.api.Trigger reject() {
                            return new org.h2.api.Trigger() {
                                public void init(java.sql.Connection conn, String schemaName, String triggerName,
                                        String tableName, boolean before, int type) {}
                                public void fire(java.sql.Connection conn, Object[] oldRow, Object[] newRow)
                                        throws java.sql.SQLException {
                                    throw new java.sql.SQLException("%s");
                                }
                                public void close() {}
                                public void remove() {}
                            };
                        }
                        $$
                        """.formatted(IMMUTABLE_MESSAGE));
                return;
            }
        }
        throw new IllegalStateException("Cannot protect obligation payments on database: " + product);
    }
}
