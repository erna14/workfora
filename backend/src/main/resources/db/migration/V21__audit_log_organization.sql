ALTER TABLE audit_logs ADD COLUMN organization_id UUID;

UPDATE audit_logs
SET organization_id = (
    SELECT obligation.organization_id
    FROM employee_obligations obligation
    WHERE obligation.id = audit_logs.entity_id
)
WHERE entity_type = 'EmployeeObligation'
  AND organization_id IS NULL;

UPDATE audit_logs
SET organization_id = (
    SELECT account.organization_id
    FROM employee_bank_accounts account
    WHERE account.id = audit_logs.entity_id
)
WHERE entity_type = 'EmployeeBankAccount'
  AND organization_id IS NULL;

UPDATE audit_logs
SET organization_id = (
    SELECT employee.organization_id
    FROM employees employee
    WHERE employee.id = audit_logs.entity_id
)
WHERE entity_type = 'Employee'
  AND organization_id IS NULL;

UPDATE audit_logs
SET organization_id = (
    SELECT employee.organization_id
    FROM attendance_records attendance
    JOIN employees employee ON employee.id = attendance.employee_id
    WHERE attendance.id = audit_logs.entity_id
)
WHERE entity_type = 'AttendanceRecord'
  AND organization_id IS NULL;

UPDATE audit_logs
SET organization_id = entity_id
WHERE entity_type = 'Organization'
  AND organization_id IS NULL
  AND entity_id IS NOT NULL;

ALTER TABLE audit_logs
    ADD CONSTRAINT fk_audit_logs_organization
        FOREIGN KEY (organization_id) REFERENCES organizations (id);

CREATE INDEX idx_audit_logs_organization_created
    ON audit_logs (organization_id, created_at DESC);
