CREATE TABLE employee_contracts (
    id                  UUID PRIMARY KEY,
    organization_id     UUID NOT NULL REFERENCES organizations(id),
    employee_id         UUID NOT NULL REFERENCES employees(id),
    employment_type     VARCHAR(50) NOT NULL,
    contract_type       VARCHAR(50) NOT NULL,
    start_date          DATE NOT NULL,
    end_date            DATE,
    probation_end_date  DATE,
    work_arrangement    VARCHAR(20) NOT NULL,
    weekly_hours        NUMERIC(5, 2),
    termination_date    DATE,
    termination_reason  VARCHAR(500),
    status              VARCHAR(20) NOT NULL,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at          TIMESTAMP WITH TIME ZONE NOT NULL,
    created_by          UUID,
    updated_by          UUID,
    CONSTRAINT ck_employee_contracts_status CHECK (status IN ('CURRENT', 'ENDED')),
    CONSTRAINT ck_employee_contracts_arrangement CHECK (work_arrangement IN ('ONSITE', 'REMOTE', 'HYBRID'))
);

CREATE INDEX idx_employee_contracts_employee ON employee_contracts(organization_id, employee_id);
CREATE INDEX idx_employee_contracts_current ON employee_contracts(employee_id, status);

CREATE TABLE employee_addresses (
    id               UUID PRIMARY KEY,
    organization_id  UUID NOT NULL REFERENCES organizations(id),
    employee_id      UUID NOT NULL REFERENCES employees(id),
    line1            VARCHAR(255) NOT NULL,
    line2            VARCHAR(255),
    city             VARCHAR(100),
    region           VARCHAR(100),
    postal_code      VARCHAR(20),
    country          VARCHAR(100) NOT NULL,
    primary_address  BOOLEAN NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at       TIMESTAMP WITH TIME ZONE NOT NULL,
    created_by       UUID,
    updated_by       UUID
);

CREATE INDEX idx_employee_addresses_employee ON employee_addresses(organization_id, employee_id);
CREATE INDEX idx_employee_addresses_primary ON employee_addresses(employee_id, primary_address);
