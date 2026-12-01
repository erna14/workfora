import { Button, Group, Stack, Text } from '@mantine/core'
import type { ReactNode } from 'react'
import { AppDrawer } from '@/components/ui/AppDrawer'

interface ConfirmBulkDrawerProps {
  opened: boolean
  title: string
  body: ReactNode
  errors?: string[]
  confirmLabel: string
  busy?: boolean
  onClose: () => void
  onConfirm: () => void
  onExitTransitionEnd?: () => void
  confirmColor?: string
}

export function ConfirmBulkDrawer({
  opened,
  title,
  body,
  errors = [],
  confirmLabel,
  busy = false,
  onClose,
  onConfirm,
  onExitTransitionEnd,
  confirmColor = 'red',
}: ConfirmBulkDrawerProps) {
  return (
    <AppDrawer
      opened={opened}
      onClose={() => {
        if (!busy) onClose()
      }}
      onExitTransitionEnd={onExitTransitionEnd}
      title={title}
    >
      <Stack>
        {typeof body === 'string' ? <Text size="sm">{body}</Text> : body}
        {errors.map((line) => (
          <Text key={line} size="sm" c="red">
            {line}
          </Text>
        ))}
        <Group justify="flex-end">
          <Button variant="default" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button color={confirmColor} loading={busy} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </Group>
      </Stack>
    </AppDrawer>
  )
}
