import { z } from 'zod'
import { api } from '../../services/apiClient'
import type { ApiResponse, PageResponse } from '../../types/api'

export interface HolidayItem {
  id: string
  name: string
  holidayDate: string
  description?: string | null
}

export const holidayFormSchema = z.object({
  name: z.string().trim().min(1, 'Enter a holiday name.').max(150),
  holidayDate: z.string().min(1, 'Choose a date.'),
  description: z.string().trim().max(1000).optional(),
})

export type HolidayFormValues = z.infer<typeof holidayFormSchema>

export async function fetchHolidays(): Promise<HolidayItem[]> {
  const first = await api.get<PageResponse<HolidayItem>>('/leave/holidays?size=100')
  const rows = [...first.data]
  const pages = Math.min(first.meta.totalPages ?? 1, 6)
  for (let page = 1; page < pages; page++) {
    const next = await api.get<PageResponse<HolidayItem>>(`/leave/holidays?size=100&page=${page}`)
    rows.push(...next.data)
  }
  return rows
}

export function createHoliday(values: HolidayFormValues) {
  return api.post<ApiResponse<HolidayItem>>('/leave/holidays', {
    name: values.name.trim(),
    holidayDate: values.holidayDate,
    description: values.description?.trim() || null,
  })
}

export function updateHoliday(id: string, values: HolidayFormValues) {
  return api.put<ApiResponse<HolidayItem>>(`/leave/holidays/${id}`, {
    name: values.name.trim(),
    holidayDate: values.holidayDate,
    description: values.description?.trim() || null,
  })
}

export function deleteHoliday(id: string) {
  return api.delete<void>(`/leave/holidays/${id}`)
}
