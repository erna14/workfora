import { ChartTooltip } from '@mantine/charts'
import type { ComponentProps, ReactNode } from 'react'

export const DEPARTMENT_BAR_COLORS = [
  'brand.5',
  'teal.5',
  'violet.5',
  'orange.5',
  'cyan.5',
  'pink.5',
  'lime.5',
  'indigo.5',
  'yellow.5',
  'grape.5',
] as const

export const HEADCOUNT_SERIES = [{ name: 'count', color: 'brand.5', label: 'Employees' }] as const

export type ChartTooltipPayload = NonNullable<ComponentProps<typeof ChartTooltip>['payload']>

interface HeadcountChartTooltipProps {
  label?: ReactNode
  payload?: ChartTooltipPayload | null
}

/** Tooltip dots use series color by default; remap to each bar's data.color. */
export function HeadcountChartTooltip({ label, payload }: HeadcountChartTooltipProps) {
  if (!payload?.length) return null

  const coloredPayload: ChartTooltipPayload = payload.map((item) => {
    const row = item.payload as { color?: string } | undefined
    return {
      ...item,
      color: row?.color ?? item.color,
    }
  })

  return <ChartTooltip label={label} payload={coloredPayload} series={[...HEADCOUNT_SERIES]} />
}
