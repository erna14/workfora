-- (id) is already unique. This constraint lets obligations reference an employee and organization together.
ALTER TABLE employees
    ADD CONSTRAINT uq_employees_id_organization UNIQUE (id, organization_id);

CREATE TABLE employee_obligations (
    id                       UUID PRIMARY KEY,
    organization_id          UUID NOT NULL REFERENCES organizations(id),
    employee_id              UUID NOT NULL,
    obligation_type          VARCHAR(30) NOT NULL,
    name                     VARCHAR(150) NOT NULL,
    notes                    VARCHAR(1000),
    original_amount          NUMERIC(12, 2) NOT NULL,
    remaining_balance        NUMERIC(12, 2) NOT NULL,
    currency                 VARCHAR(3) NOT NULL,
    monthly_deduction_amount NUMERIC(12, 2) NOT NULL,
    deduction_priority       INT NOT NULL DEFAULT 0,
    start_date               DATE NOT NULL,
    end_date                 DATE,
    status                   VARCHAR(20) NOT NULL,
    cancelled_at             TIMESTAMP WITH TIME ZONE,
    cancelled_by             UUID REFERENCES users(id),
    cancellation_reason      VARCHAR(1000),
    created_at               TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at               TIMESTAMP WITH TIME ZONE NOT NULL,
    created_by               UUID,
    updated_by               UUID,
    CONSTRAINT uq_employee_obligations_identity UNIQUE (id, organization_id, employee_id),
    CONSTRAINT fk_employee_obligations_employee_org
        FOREIGN KEY (employee_id, organization_id) REFERENCES employees (id, organization_id),
    CONSTRAINT ck_employee_obligations_type
        CHECK (obligation_type IN ('LOAN', 'SALARY_ADVANCE', 'OTHER_DEDUCTION')),
    CONSTRAINT ck_employee_obligations_status
        CHECK (status IN ('ACTIVE', 'PAID', 'PAUSED', 'CANCELLED')),
    CONSTRAINT ck_employee_obligations_currency CHECK (CHAR_LENGTH(currency) = 3),
    CONSTRAINT ck_employee_obligations_amounts CHECK (
        original_amount > 0
        AND monthly_deduction_amount > 0
        AND monthly_deduction_amount <= original_amount
        AND deduction_priority >= 0
    ),
    CONSTRAINT ck_employee_obligations_balance CHECK (
        (status = 'PAID' AND remaining_balance = 0)
        OR (status <> 'PAID' AND remaining_balance > 0 AND remaining_balance <= original_amount)
    ),
    CONSTRAINT ck_employee_obligations_dates CHECK (end_date IS NULL OR end_date >= start_date),
    CONSTRAINT ck_employee_obligations_cancelled CHECK (status <> 'CANCELLED' OR cancelled_at IS NOT NULL)
);

CREATE INDEX idx_employee_obligations_employee
    ON employee_obligations (organization_id, employee_id, status);

CREATE TABLE employee_obligation_payments (
    id                UUID PRIMARY KEY,
    organization_id   UUID NOT NULL,
    employee_id       UUID NOT NULL,
    obligation_id     UUID NOT NULL,
    amount            NUMERIC(12, 2) NOT NULL,
    payment_date      DATE NOT NULL,
    source            VARCHAR(20) NOT NULL,
    payroll_period_id UUID,
    payslip_id        UUID,
    status            VARCHAR(20) NOT NULL,
    created_at        TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at        TIMESTAMP WITH TIME ZONE NOT NULL,
    created_by        UUID,
    updated_by        UUID,
    CONSTRAINT fk_employee_obligation_payments_obligation
        FOREIGN KEY (obligation_id, organization_id, employee_id)
        REFERENCES employee_obligations (id, organization_id, employee_id),
    CONSTRAINT fk_employee_obligation_payments_period
        FOREIGN KEY (payroll_period_id) REFERENCES payroll_periods (id),
    CONSTRAINT fk_employee_obligation_payments_payslip
        FOREIGN KEY (payslip_id) REFERENCES payslips (id),
    CONSTRAINT ck_employee_obligation_payments_amount CHECK (amount > 0),
    CONSTRAINT ck_employee_obligation_payments_source CHECK (source IN ('MANUAL', 'PAYROLL')),
    CONSTRAINT ck_employee_obligation_payments_status CHECK (status IN ('APPLIED', 'REVERSED')),
    CONSTRAINT ck_employee_obligation_payments_manual CHECK (
        source <> 'MANUAL' OR (payroll_period_id IS NULL AND payslip_id IS NULL)
    )
);

CREATE INDEX idx_employee_obligation_payments_obligation
    ON employee_obligation_payments (obligation_id, payment_date);

INSERT INTO permissions (id, code, description, created_at, updated_at) VALUES
 ('a0000000-0000-0000-0000-000000000032', 'employee:obligation:read', 'View employee loans and deductions', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
 ('a0000000-0000-0000-0000-000000000033', 'employee:obligation:write', 'Manage employee loans and deductions', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN ('employee:obligation:read', 'employee:obligation:write')
WHERE r.code IN ('SUPER_ADMIN', 'HR_ADMIN');
