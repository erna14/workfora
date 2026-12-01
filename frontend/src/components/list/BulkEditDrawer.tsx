import { Stack, Text } from '@mantine/core'
import type { ReactNode } from 'react'
import { AppDrawer } from '@/components/ui/AppDrawer'

interface BulkEditDrawerProps {
  opened: boolean
  title: string
  errors?: string[]
  busy?: boolean
  onClose: () => void
  children: ReactNode
}

export function BulkEditDrawer({
  opened,
  title,
  errors = [],
  busy = false,
  onClose,
  children,
}: BulkEditDrawerProps) {
  return (
    <AppDrawer
      opened={opened}
      onClose={() => {
        if (!busy) onClose()
      }}
      title={title}
    >
      {errors.length > 0 ? (
        <Stack gap={4} mb="md">
          {errors.map((line) => (
            <Text key={line} size="sm" c="red">
              {line}
            </Text>
          ))}
        </Stack>
      ) : null}
      {opened ? children : null}
    </AppDrawer>
  )
}
