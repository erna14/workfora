import type { UseQueryResult } from '@tanstack/react-query'
import { useMemo } from 'react'
import type { ReactNode } from 'react'
import type { PageResponse } from '@/types/api'
import { PageHeader } from '@/components/ui/PageHeader'
import { QueryState } from '@/components/ui/QueryState'
import { createDataTableHelper, DataTable } from './DataTable'

interface Column<T extends object> {
  id: string
  header: string
  cell: (row: T) => ReactNode
}

interface ReadOnlyResourcePageProps<T extends object> {
  title: string
  description: string
  query: UseQueryResult<PageResponse<T>>
  columns: Array<Column<T>>
  getRowId: (row: T) => string
  emptyTitle?: string
  emptyDescription?: string
}

export function ReadOnlyResourcePage<T extends object>({
  title,
  description,
  query,
  columns,
  getRowId,
  emptyTitle,
  emptyDescription = 'Records will appear here once created via the API.',
}: ReadOnlyResourcePageProps<T>) {
  const helper = useMemo(() => createDataTableHelper<T>(), [])
  const rows = query.data?.data ?? []
  const tableColumns = useMemo(
    () =>
      helper.columns(
        columns.map((column) =>
          helper.display({
            id: column.id,
            header: column.header,
            cell: ({ row }) => column.cell(row.original),
          }),
        ),
      ),
    [columns, helper],
  )

  return (
    <>
      <PageHeader title={title} description={description} />
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={!query.isLoading && !query.isError && rows.length === 0}
        emptyTitle={emptyTitle ?? `No ${title.toLowerCase()} yet`}
        emptyDescription={emptyDescription}
      >
        <DataTable
          data={rows}
          columns={tableColumns}
          page={query.data?.meta.page ?? 0}
          pageSize={query.data?.meta.size ?? (rows.length || 20)}
          totalPages={query.data?.meta.totalPages ?? 1}
          totalElements={query.data?.meta.totalElements ?? rows.length}
          onPageChange={() => undefined}
          getRowId={getRowId}
        />
      </QueryState>
    </>
  )
}
