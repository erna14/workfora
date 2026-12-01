import { useCallback, useState } from 'react'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'

interface UsePagedListStateOptions<TStatus extends string = string> {
  initialPageSize?: number
  initialSort?: string
  debounceMs?: number
  initialStatus?: TStatus | null
}

export function usePagedListState<TStatus extends string = string>(
  options: UsePagedListStateOptions<TStatus> = {},
) {
  const {
    initialPageSize = 20,
    initialSort,
    debounceMs = 300,
    initialStatus = null,
  } = options

  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(initialPageSize)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<TStatus | null>(initialStatus)
  const [sort, setSort] = useState(initialSort ?? '')
  const [debouncedSearch] = useDebouncedValue(search, debounceMs)

  const filtersDirty =
    Boolean(search.trim()) ||
    status != null ||
    (initialSort ? sort !== initialSort : Boolean(sort))

  const clearFilters = useCallback(() => {
    setSearch('')
    setStatus(null)
    if (initialSort) setSort(initialSort)
    else setSort('')
    setPage(0)
  }, [initialSort])

  const changePageSize = useCallback((size: number) => {
    setPageSize(size)
    setPage(0)
  }, [])

  return {
    page,
    setPage,
    pageSize,
    setPageSize: changePageSize,
    search,
    setSearch: (value: string) => {
      setSearch(value)
      setPage(0)
    },
    status,
    setStatus: (value: TStatus | null) => {
      setStatus(value)
      setPage(0)
    },
    sort,
    setSort: (value: string) => {
      setSort(value)
      setPage(0)
    },
    debouncedSearch,
    filtersDirty,
    clearFilters,
  }
}
