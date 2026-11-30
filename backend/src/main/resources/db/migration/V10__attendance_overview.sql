-- Working days on schedules + attendance correction request workflow

ALTER TABLE work_schedules
    ADD COLUMN working_days VARCHAR(32) NOT NULL DEFAULT '1,2,3,4,5';

UPDATE work_schedules
SET working_days = '1,2,3,4,5'
WHERE working_days IS NULL OR working_days = '';

CREATE TABLE attendance_correction_requests (
    id                      UUID PRIMARY KEY,
    organization_id         UUID NOT NULL REFERENCES organizations(id),
    employee_id             UUID NOT NULL REFERENCES employees(id),
    work_date               DATE NOT NULL,
    attendance_record_id    UUID REFERENCES attendance_records(id) ON DELETE SET NULL,
    requested_check_in_at   TIMESTAMP WITH TIME ZONE,
    requested_check_out_at  TIMESTAMP WITH TIME ZONE,
    reason                  VARCHAR(1000) NOT NULL,
    status                  VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    reviewed_by             UUID REFERENCES users(id),
    reviewed_at             TIMESTAMP WITH TIME ZONE,
    review_notes            VARCHAR(1000),
    created_at              TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at              TIMESTAMP WITH TIME ZONE NOT NULL,
    created_by              UUID,
    updated_by              UUID
);

CREATE INDEX idx_attendance_corr_req_org_status
    ON attendance_correction_requests(organization_id, status);

CREATE INDEX idx_attendance_corr_req_employee_date
    ON attendance_correction_requests(employee_id, work_date);