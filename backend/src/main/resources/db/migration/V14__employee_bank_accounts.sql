CREATE TABLE employee_bank_accounts (
    id                   UUID PRIMARY KEY,
    organization_id      UUID NOT NULL REFERENCES organizations(id),
    employee_id          UUID NOT NULL REFERENCES employees(id),
    bank_name            VARCHAR(150) NOT NULL,
    account_holder       VARCHAR(150) NOT NULL,
    account_number       VARCHAR(50) NOT NULL,
    currency             VARCHAR(3) NOT NULL,
    primary_account      BOOLEAN NOT NULL DEFAULT FALSE,
    verification_status  VARCHAR(20) NOT NULL,
    verified_at          TIMESTAMP WITH TIME ZONE,
    verified_by          UUID REFERENCES users(id),
    archived             BOOLEAN NOT NULL DEFAULT FALSE,
    archived_at          TIMESTAMP WITH TIME ZONE,
    created_at           TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at           TIMESTAMP WITH TIME ZONE NOT NULL,
    created_by           UUID,
    updated_by           UUID,
    CONSTRAINT ck_employee_bank_accounts_status CHECK (verification_status IN ('UNVERIFIED', 'VERIFIED')),
    CONSTRAINT ck_employee_bank_accounts_currency CHECK (CHAR_LENGTH(currency) = 3)
);

CREATE INDEX idx_employee_bank_accounts_employee ON employee_bank_accounts(organization_id, employee_id);
CREATE INDEX idx_employee_bank_accounts_primary ON employee_bank_accounts(employee_id, primary_account, archived);

INSERT INTO permissions (id, code, description, created_at, updated_at) VALUES
 ('a0000000-0000-0000-0000-000000000030', 'employee:bank:read', 'View employee bank accounts', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
 ('a0000000-0000-0000-0000-000000000031', 'employee:bank:write', 'Manage employee bank accounts', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN ('employee:bank:read', 'employee:bank:write')
WHERE r.code IN ('SUPER_ADMIN', 'HR_ADMIN');
