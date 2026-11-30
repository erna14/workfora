import { Button, Group, Stack, Text, Textarea, TextInput } from '@mantine/core'
import { useEffect, useState } from 'react'
import { AppDrawer } from '../../components/ui/AppDrawer'
import { ApiError } from '../../types/api'
import {
  createHoliday,
  deleteHoliday,
  holidayFormSchema,
  updateHoliday,
  type HolidayFormValues,
  type HolidayItem,
} from './workRecordsHolidays'

interface HolidayManageDrawerProps {
  opened: boolean
  mode: 'create' | 'edit'
  initial?: HolidayItem | null
  defaultDate: string
  onClose: () => void
  onSaved: () => void
  onDeleted: () => void
}

const emptyForm: HolidayFormValues = { name: '', holidayDate: '', description: '' }

export function HolidayManageDrawer({
  opened,
  mode,
  initial,
  defaultDate,
  onClose,
  onSaved,
  onDeleted,
}: HolidayManageDrawerProps) {
  const [form, setForm] = useState<HolidayFormValues>(emptyForm)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!opened) return
    setError('')
    setConfirmDelete(false)
    if (mode === 'edit' && initial) {
      setForm({
        name: initial.name,
        holidayDate: initial.holidayDate,
        description: initial.description ?? '',
      })
      return
    }
    setForm({ name: '', holidayDate: defaultDate, description: '' })
  }, [defaultDate, initial, mode, opened])

  async function submit() {
    const parsed = holidayFormSchema.safeParse(form)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the holiday details.')
      return
    }
    setSaving(true)
    setError('')
    try {
      if (mode === 'edit' && initial) {
        await updateHoliday(initial.id, parsed.data)
      } else {
        await createHoliday(parsed.data)
      }
      onSaved()
      onClose()
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        setError('That date already has a holiday.')
      } else {
        setError(caught instanceof Error ? caught.message : 'Could not save the holiday.')
      }
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!initial) return
    setDeleting(true)
    setError('')
    try {
      await deleteHoliday(initial.id)
      onDeleted()
      onClose()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not delete the holiday.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AppDrawer
      opened={opened}
      onClose={onClose}
      title={mode === 'edit' ? 'Edit holiday' : 'Add holiday'}
    >
      {confirmDelete && initial ? (
        <Stack gap="sm">
          <Text size="sm">
            Delete <strong>{initial.name}</strong> on {initial.holidayDate}? This removes it from the
            calendar for everyone.
          </Text>
          {error ? (
            <Text size="sm" c="red">
              {error}
            </Text>
          ) : null}
          <Group justify="flex-end">
            <Button variant="default" disabled={deleting} onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button color="red" loading={deleting} onClick={() => void remove()}>
              Delete holiday
            </Button>
          </Group>
        </Stack>
      ) : (
        <Stack gap="sm">
          <TextInput
            label="Name"
            placeholder="New Year's Day"
            value={form.name}
            onChange={(event) => {
              const name = event.currentTarget.value
              setForm((current) => ({ ...current, name }))
            }}
            required
          />
          <TextInput
            type="date"
            label="Date"
            value={form.holidayDate}
            onChange={(event) => {
              const holidayDate = event.currentTarget.value
              setForm((current) => ({ ...current, holidayDate }))
            }}
            required
          />
          <Textarea
            label="Description"
            placeholder="Optional note for this holiday"
            minRows={3}
            value={form.description ?? ''}
            onChange={(event) => {
              const description = event.currentTarget.value
              setForm((current) => ({ ...current, description }))
            }}
          />
          {error ? (
            <Text size="sm" c="red">
              {error}
            </Text>
          ) : null}
          <Group justify="space-between">
            {mode === 'edit' ? (
              <Button variant="subtle" color="red" onClick={() => setConfirmDelete(true)}>
                Delete
              </Button>
            ) : (
              <span />
            )}
            <Group>
              <Button variant="default" onClick={onClose}>
                Cancel
              </Button>
              <Button loading={saving} onClick={() => void submit()}>
                {mode === 'edit' ? 'Save changes' : 'Save holiday'}
              </Button>
            </Group>
          </Group>
        </Stack>
      )}
    </AppDrawer>
  )
}
