import { Button, Stack, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useState } from 'react'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { errorMessage } from '@/utils/format'
import { useAddSalaryComponentMutation } from '../hooks'
import type { SalaryComponentFormValues } from '../schemas'
import type { SalaryComponent, SalaryStructure } from '../types'
import { componentCalculationLabel } from '../utils'
import { SalaryComponentForm } from './SalaryComponentForm'
import classes from './SalaryStructureDetails.module.css'

interface SalaryStructureDetailsProps {
  structure: SalaryStructure
  canWrite: boolean
}

function ComponentList({ title, rows, currency }: { title: string; rows: SalaryComponent[]; currency: string }) {
  return (
    <section className={classes.section}>
      <h3 className={classes.sectionTitle}>{title}</h3>
      {rows.length === 0 ? <p className={classes.note}>None</p> : null}
      <dl className={classes.moneyList}>
        {rows.map((component) => (
          <div key={component.id} className={classes.moneyRow}>
            <dt>
              {component.name}
              <span> · order {component.sortOrder}</span>
            </dt>
            <dd>{componentCalculationLabel(component, currency)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function SalaryStructureDetails({ structure, canWrite }: SalaryStructureDetailsProps) {
  const [adding, setAdding] = useState(false)
  const add = useAddSalaryComponentMutation(structure.id)
  const components = [...structure.components].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
  const earnings = components.filter((component) => component.componentType.toUpperCase() === 'EARNING')
  const deductions = components.filter((component) => component.componentType.toUpperCase() === 'DEDUCTION')
  const other = components.filter((component) => !['EARNING', 'DEDUCTION'].includes(component.componentType.toUpperCase()))
  const nextSort = components.reduce((max, component) => Math.max(max, component.sortOrder), 0) + (components.length ? 1 : 0)

  async function submit(values: SalaryComponentFormValues) {
    try {
      await add.mutateAsync({
        name: values.name.trim(),
        componentType: values.componentType,
        amount: values.method === 'FIXED' ? values.amount : null,
        percentage: values.method === 'PERCENTAGE' ? values.percentage : null,
        sortOrder: values.sortOrder,
      })
      notifications.show({ color: 'green', message: 'Component added' })
      setAdding(false)
    } catch (error) {
      notifications.show({ color: 'red', message: errorMessage(error) })
    }
  }

  return (
    <Stack gap="lg">
      <div>
        <GroupStatus active={structure.active} />
        <Text size="sm" mt={6}>
          {structure.currency}
          {structure.description ? ` · ${structure.description}` : ''}
        </Text>
        <p className={classes.note}>
          Basic salary is added automatically when payroll runs. Earnings increase gross pay. Deductions are subtracted
          from gross pay. A stored fixed amount is used instead of a percentage.
        </p>
      </div>
      <ComponentList title="Earnings" rows={earnings} currency={structure.currency} />
      <ComponentList title="Deductions" rows={deductions} currency={structure.currency} />
      {other.length > 0 ? <ComponentList title="Other components" rows={other} currency={structure.currency} /> : null}
      <p className={classes.note}>Components cannot be edited or removed. The API only supports adding them.</p>
      {canWrite && !adding ? (
        <Button variant="default" onClick={() => setAdding(true)} style={{ alignSelf: 'flex-start' }}>
          Add component
        </Button>
      ) : null}
      {canWrite && adding ? (
        <SalaryComponentForm nextSortOrder={nextSort} onCancel={() => setAdding(false)} onSubmit={submit} />
      ) : null}
    </Stack>
  )
}

function GroupStatus({ active }: { active: boolean }) {
  return <StatusBadge status={active ? 'ACTIVE' : 'INACTIVE'} />
}
