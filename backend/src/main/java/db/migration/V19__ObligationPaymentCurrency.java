package db.migration;

import java.sql.Statement;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;

/**
 * Each payment stores the obligation currency from the moment it was recorded.
 * PostgreSQL and H2 need different trigger syntax. The payment immutability
 * trigger is dropped only long enough to backfill existing rows, then restored.
 */
public class V19__ObligationPaymentCurrency extends BaseJavaMigration {

    static final String CURRENCY_FROZEN = "Currency cannot change after a payment";
    static final String CURRENCY_MISMATCH = "Payment currency must match the obligation currency";

    @Override
    public void migrate(Context context) throws Exception {
        String product = context.getConnection().getMetaData().getDatabaseProductName();
        String name = product == null ? "" : product.toLowerCase();
        try (Statement statement = context.getConnection().createStatement()) {
            if (name.contains("postgresql")) {
                migratePostgreSql(statement);
                return;
            }
            if (name.contains("h2")) {
                migrateH2(statement);
                return;
            }
        }
        throw new IllegalStateException("Cannot enforce obligation currency on database: " + product);
    }

    private static void migratePostgreSql(Statement statement) throws Exception {
        statement.execute("""
                DROP TRIGGER IF EXISTS trg_employee_obligation_payments_immutable
                    ON employee_obligation_payments
                """);
        backfillCurrency(statement);
        statement.execute("""
                CREATE TRIGGER trg_employee_obligation_payments_immutable
                    BEFORE UPDATE OR DELETE ON employee_obligation_payments
                    FOR EACH ROW
                    EXECUTE FUNCTION employee_obligation_payments_immutable()
                """);
        statement.execute("""
                CREATE FUNCTION employee_obligations_currency_immutable()
                RETURNS trigger
                LANGUAGE plpgsql
                AS $fn$
                BEGIN
                    IF NEW.currency IS DISTINCT FROM OLD.currency AND EXISTS (
                        SELECT 1
                        FROM employee_obligation_payments
                        WHERE obligation_id = OLD.id
                    ) THEN
                        RAISE EXCEPTION '%s';
                    END IF;
                    RETURN NEW;
                END;
                $fn$
                """.formatted(CURRENCY_FROZEN));
        statement.execute("""
                CREATE TRIGGER trg_employee_obligations_currency_immutable
                    BEFORE UPDATE ON employee_obligations
                    FOR EACH ROW
                    EXECUTE FUNCTION employee_obligations_currency_immutable()
                """);
        statement.execute("""
                CREATE FUNCTION employee_obligation_payments_currency_matches()
                RETURNS trigger
                LANGUAGE plpgsql
                AS $fn$
                DECLARE
                    obligation_currency VARCHAR(3);
                BEGIN
                    SELECT currency INTO obligation_currency
                    FROM employee_obligations
                    WHERE id = NEW.obligation_id;
                    IF obligation_currency IS DISTINCT FROM NEW.currency THEN
                        RAISE EXCEPTION '%s';
                    END IF;
                    RETURN NEW;
                END;
                $fn$
                """.formatted(CURRENCY_MISMATCH));
        statement.execute("""
                CREATE TRIGGER trg_employee_obligation_payments_currency_matches
                    BEFORE INSERT ON employee_obligation_payments
                    FOR EACH ROW
                    EXECUTE FUNCTION employee_obligation_payments_currency_matches()
                """);
    }

    private static void migrateH2(Statement statement) throws Exception {
        statement.execute("DROP TRIGGER IF EXISTS trg_employee_obligation_payments_immutable");
        backfillCurrency(statement);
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
                            throw new java.sql.SQLException("Obligation payment records are immutable");
                        }
                        public void close() {}
                        public void remove() {}
                    };
                }
                $$
                """);
        statement.execute("""
                CREATE TRIGGER trg_employee_obligations_currency_immutable
                BEFORE UPDATE ON employee_obligations
                FOR EACH ROW AS $$
                org.h2.tools.TriggerAdapter reject() {
                    return new org.h2.tools.TriggerAdapter() {
                        public void fire(java.sql.Connection conn, java.sql.ResultSet oldRow, java.sql.ResultSet newRow)
                                throws java.sql.SQLException {
                            if (oldRow == null || newRow == null) {
                                return;
                            }
                            String oldCurrency = oldRow.getString("currency");
                            String newCurrency = newRow.getString("currency");
                            if (oldCurrency != null && oldCurrency.equals(newCurrency)) {
                                return;
                            }
                            try (java.sql.PreparedStatement ps = conn.prepareStatement(
                                    "SELECT COUNT(*) FROM employee_obligation_payments WHERE obligation_id = ?")) {
                                ps.setObject(1, oldRow.getObject("id"));
                                try (java.sql.ResultSet rs = ps.executeQuery()) {
                                    rs.next();
                                    if (rs.getLong(1) > 0) {
                                        throw new java.sql.SQLException("%s");
                                    }
                                }
                            }
                        }
                    };
                }
                $$
                """.formatted(CURRENCY_FROZEN));
        statement.execute("""
                CREATE TRIGGER trg_employee_obligation_payments_currency_matches
                BEFORE INSERT ON employee_obligation_payments
                FOR EACH ROW AS $$
                org.h2.tools.TriggerAdapter reject() {
                    return new org.h2.tools.TriggerAdapter() {
                        public void fire(java.sql.Connection conn, java.sql.ResultSet oldRow, java.sql.ResultSet newRow)
                                throws java.sql.SQLException {
                            if (newRow == null) {
                                return;
                            }
                            String paymentCurrency = newRow.getString("currency");
                            try (java.sql.PreparedStatement ps = conn.prepareStatement(
                                    "SELECT currency FROM employee_obligations WHERE id = ?")) {
                                ps.setObject(1, newRow.getObject("obligation_id"));
                                try (java.sql.ResultSet rs = ps.executeQuery()) {
                                    if (!rs.next() || paymentCurrency == null
                                            || !paymentCurrency.equals(rs.getString(1))) {
                                        throw new java.sql.SQLException("%s");
                                    }
                                }
                            }
                        }
                    };
                }
                $$
                """.formatted(CURRENCY_MISMATCH));
    }

    private static void backfillCurrency(Statement statement) throws Exception {
        statement.execute("""
                UPDATE employee_obligations
                SET currency = UPPER(currency)
                WHERE currency <> UPPER(currency)
                """);
        statement.execute("""
                ALTER TABLE employee_obligation_payments ADD COLUMN currency VARCHAR(3)
                """);
        statement.execute("""
                UPDATE employee_obligation_payments
                SET currency = (
                    SELECT obligation.currency
                    FROM employee_obligations obligation
                    WHERE obligation.id = employee_obligation_payments.obligation_id
                )
                """);
        statement.execute("""
                ALTER TABLE employee_obligation_payments ALTER COLUMN currency SET NOT NULL
                """);
        statement.execute("""
                ALTER TABLE employee_obligation_payments
                ADD CONSTRAINT ck_employee_obligation_payments_currency
                CHECK (currency ~ '^[A-Z]{3}$')
                """);
    }
}
