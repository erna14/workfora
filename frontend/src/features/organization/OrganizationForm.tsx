import { Button, Group, MultiSelect, Select, SimpleGrid, Stack, TextInput } from '@mantine/core'
import { useForm } from '@tanstack/react-form'
import type { Organization } from '../../types/organization'
import { fieldError } from '../../utils/fieldError'
import { organizationFormSchema, type OrganizationFormValues } from './schemas'
import {
  COMPANY_SIZE_OPTIONS,
  COUNTRY_OPTIONS,
  CURRENCY_OPTIONS,
  INDUSTRY_OPTIONS,
  TIMEZONE_OPTIONS,
  WEEKDAY_OPTIONS,
} from './structure'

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
    workingDays: organization.workingDays?.length ? organization.workingDays : ['MON', 'TUE', 'WED', 'THU', 'FRI'],
    workStartTime: organization.workStartTime?.slice(0, 5) || '09:00',
    workEndTime: organization.workEndTime?.slice(0, 5) || '17:00',
  }
}

export function OrganizationForm({
  organization,
  submitLabel = 'Save changes',
  onSubmit,
  onCancel,
}: OrganizationFormProps) {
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
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <Stack gap="md">
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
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
          <form.Field name="companyEmail">
            {(field) => (
              <TextInput
                label="Company email"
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
                value={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="website">
            {(field) => (
              <TextInput
                label="Website"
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
        </SimpleGrid>

        <form.Field name="workingDays">
          {(field) => (
            <MultiSelect
              label="Working days"
              data={WEEKDAY_OPTIONS}
              value={field.state.value}
              onChange={field.handleChange}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>

        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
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
        </SimpleGrid>

        <Group justify="flex-end" mt="sm">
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
        </Group>
      </Stack>
    </form>
  )
}
