import { Button, Group, MultiSelect, Select, TextInput } from '@mantine/core'
import { Search, X } from 'lucide-react'
import { ATTENDANCE_STATUS_FILTERS, type AttendanceFilterStatus } from '../workRecordsClassification'

export interface WorkRecordsFilterState {
  search: string
  departmentId: string
  teamId: string
  statuses: AttendanceFilterStatus[]
}

interface Option {
  value: string
  label: string
}

interface WorkRecordsFiltersProps {
  value: WorkRecordsFilterState
  departments: Option[]
  teams: Option[]
  onChange: (next: WorkRecordsFilterState) => void
  onClear: () => void
}

export function WorkRecordsFilters({ value, departments, teams, onChange, onClear }: WorkRecordsFiltersProps) {
  const active =
    value.search.trim().length > 0 ||
    value.departmentId !== 'all' ||
    value.teamId !== 'all' ||
    value.statuses.length > 0

  return (
    <Group gap="xs" align="flex-end" wrap="wrap">
      <TextInput
        label="Search"
        placeholder="Name or employee ID"
        leftSection={<Search size={14} />}
        value={value.search}
        onChange={(event) => onChange({ ...value, search: event.currentTarget.value })}
        w={220}
        size="xs"
      />
      {departments.length > 0 ? (
        <Select
          label="Department"
          size="xs"
          w={170}
          value={value.departmentId}
          allowDeselect={false}
          data={[{ value: 'all', label: 'All departments' }, ...departments]}
          onChange={(next) => onChange({ ...value, departmentId: next ?? 'all' })}
        />
      ) : null}
      {teams.length > 0 ? (
        <Select
          label="Team"
          size="xs"
          w={170}
          value={value.teamId}
          allowDeselect={false}
          data={[{ value: 'all', label: 'All teams' }, ...teams]}
          onChange={(next) => onChange({ ...value, teamId: next ?? 'all' })}
        />
      ) : null}
      <MultiSelect
        label="Attendance status"
        size="xs"
        w={260}
        placeholder="Any status"
        value={value.statuses}
        data={ATTENDANCE_STATUS_FILTERS}
        clearable
        searchable
        onChange={(next) => onChange({ ...value, statuses: next as AttendanceFilterStatus[] })}
      />
      {active ? (
        <Button variant="subtle" size="xs" leftSection={<X size={14} />} onClick={onClear}>
          Clear filters
        </Button>
      ) : null}
    </Group>
  )
}
