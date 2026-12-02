import { Group, Paper, SimpleGrid, Text, ThemeIcon } from '@mantine/core'
import { Banknote, Package, PackageCheck, UserCheck } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { formatPurchaseCost, type AssetPageSummary } from '../structure'

export function AssetSummaryCards({
  totalElements,
  summary,
}: {
  totalElements: number
  summary: AssetPageSummary
}) {
  return (
    <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }} spacing="sm" mb="md">
      <SummaryCard icon={Package} color="pink" label="Total assets" value={totalElements.toLocaleString()} />
      <SummaryCard
        icon={PackageCheck}
        color="green"
        label="Available"
        value={summary.available.toLocaleString()}
      />
      <SummaryCard icon={UserCheck} color="blue" label="Assigned" value={summary.assigned.toLocaleString()} />
      <SummaryCard
        icon={Banknote}
        color="violet"
        label="Purchase value"
        value={formatPurchaseCost(summary.purchaseValue)}
      />
    </SimpleGrid>
  )
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: LucideIcon
  label: string
  value: string
  color: string
}) {
  return (
    <Paper withBorder px="sm" py="xs" radius="md">
      <Group gap="xs" wrap="nowrap">
        <ThemeIcon variant="light" color={color} size={28} radius="md">
          <Icon size={15} strokeWidth={1.75} />
        </ThemeIcon>
        <Text size="sm" truncate>
          {label}
        </Text>
      </Group>
      <Text fw={600} fz="lg" lh={1.2} mt={6}>
        {value}
      </Text>
    </Paper>
  )
}
