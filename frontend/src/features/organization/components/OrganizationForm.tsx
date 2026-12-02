import { Button, Select, TextInput } from '@mantine/core'
import { useForm } from '@tanstack/react-form'
import type { ReactNode } from 'react'
import { fieldError } from '@/utils/fieldError'
import { organizationFormSchema, type OrganizationFormValues } from '../schemas'
import { COMPANY_SIZE_OPTIONS, COUNTRY_OPTIONS, CURRENCY_OPTIONS, INDUSTRY_OPTIONS, TIMEZONE_OPTIONS, WEEKDAY_OPTIONS } from '../structure'
import type { Organization } from '../types'
import classes from './OrganizationForm.module.css'

interface OrganizationFormProps {
  organization: Organization
  submitLabel?: string
  onSubmit: (values: OrganizationFormValues) => Promise<void>
  onCancel: () => void
}

function toFormValues(organization: Organization): OrganizationFormValues {
  return {
    name: organization.name ?? '',
    legalName: organization.legalName ?? '',
    companyEmail: organization.companyEmail ?? '',
    industry: organization.industry ?? '',
    companySize: organization.companySize ?? '',
    country: organization.country ?? '',
    timezone: organization.timezone || 'UTC',
    website: organization.website ?? '',
    phone: organization.phone ?? '',
    defaultCurrency: organization.defaultCurrency || 'USD',
    workingDays: organization.workingDays?.length
      ? organization.workingDays
      : ['MON', 'TUE', 'WED', 'THU', 'FRI'],
    workStartTime: organization.workStartTime?.slice(0, 5) || '09:00',
    workEndTime: organization.workEndTime?.slice(0, 5) || '17:00',
  }
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={classes.section}>
      <h3 className={classes.sectionTitle}>{title}</h3>
      <div className={classes.grid}>{children}</div>
    </section>
  )
}

function WorkingDaysPicker({ value, onChange, error }: { value: string[]; onChange: (next: string[]) => void; error?: string }) {
  const selected = new Set(value.map((day) => day.toUpperCase()))

  function toggle(day: string) {
    const next = selected.has(day)
      ? value.filter((item) => item.toUpperCase() !== day)
      : [...value, day]
    onChange(
      WEEKDAY_OPTIONS.map((option) => option.value).filter((option) =>
        next.some((item) => item.toUpperCase() === option),
      ),
    )
  }

  return (
    <div className={`${classes.full} ${classes.dayField}`}>
      <span className={classes.dayLabel}>
        Working days <span className={classes.dayRequired}>*</span>
      </span>
      <div className={classes.dayRow} role="group" aria-label="Working days">
        {WEEKDAY_OPTIONS.map((day) => {
          const active = selected.has(day.value)
          return (
            <button
              key={day.value}
              type="button"
              className={`${classes.day} ${active ? classes.dayActive : ''}`}
              aria-pressed={active}
              onClick={() => toggle(day.value)}
            >
              {day.label}
            </button>
          )
        })}
      </div>
      {error ? <p className={classes.dayError}>{error}</p> : null}
    </div>
  )
}

export function OrganizationForm({ organization, submitLabel = 'Save changes', onSubmit, onCancel }: OrganizationFormProps) {
  const form = useForm({
    defaultValues: toFormValues(organization),
    validators: {
      onSubmit: organizationFormSchema,
    },
    onSubmit: async ({ value }) => {
      await onSubmit(value)
    },
  })

  return (
    <form
      className={classes.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <div className={classes.body}>
        <FormSection title="General">
          <form.Field name="name">
            {(field) => (
              <TextInput
                label="Organization name"
                required
                value={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="legalName">
            {(field) => (
              <TextInput
                label="Legal name"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="industry">
            {(field) => (
              <Select
                label="Industry"
                data={INDUSTRY_OPTIONS}
                searchable
                clearable
                value={field.state.value || null}
                onChange={(value) => field.handleChange(value ?? '')}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="companySize">
            {(field) => (
              <Select
                label="Company size"
                data={COMPANY_SIZE_OPTIONS}
                clearable
                value={field.state.value || null}
                onChange={(value) => field.handleChange(value ?? '')}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
        </FormSection>

        <FormSection title="Contact">
          <form.Field name="companyEmail">
            {(field) => (
              <TextInput
                label="Company email"
                placeholder="name@company.com"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="phone">
            {(field) => (
              <TextInput
                label="Phone"
                placeholder="+387 61 000 000"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="website">
            {(field) => (
              <TextInput
                className={classes.full}
                label="Website"
                placeholder="https://company.com"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
        </FormSection>

        <FormSection title="Regional">
          <form.Field name="country">
            {(field) => (
              <Select
                label="Country"
                data={COUNTRY_OPTIONS}
                searchable
                clearable
                value={field.state.value || null}
                onChange={(value) => field.handleChange(value ?? '')}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="timezone">
            {(field) => (
              <Select
                label="Timezone"
                data={TIMEZONE_OPTIONS}
                searchable
                value={field.state.value || null}
                onChange={(value) => field.handleChange(value ?? 'UTC')}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="defaultCurrency">
            {(field) => (
              <Select
                label="Default currency"
                data={CURRENCY_OPTIONS}
                value={field.state.value || null}
                onChange={(value) => field.handleChange(value ?? 'USD')}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
        </FormSection>

        <FormSection title="Schedule">
          <form.Field name="workingDays">
            {(field) => (
              <WorkingDaysPicker
                value={field.state.value}
                onChange={field.handleChange}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="workStartTime">
            {(field) => (
              <TextInput
                type="time"
                label="Work start"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="workEndTime">
            {(field) => (
              <TextInput
                type="time"
                label="Work end"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
        </FormSection>
      </div>

      <div className={classes.footer}>
        <Button variant="default" onClick={onCancel}>
          Cancel
        </Button>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" loading={isSubmitting}>
              {submitLabel}
            </Button>
          )}
        </form.Subscribe>
      </div>
    </form>
  )
}
