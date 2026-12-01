import { ReadOnlyResourcePage } from '@/components/list'
import { useTeamsQuery } from '../hooks'

export default function TeamsPage() {
  const query = useTeamsQuery()
  return (
    <ReadOnlyResourcePage
      title="Teams"
      description="Teams within departments"
      query={query}
      getRowId={(row) => row.id}
      columns={[
        { id: 'name', header: 'Name', cell: (row) => row.name },
        {
          id: 'department',
          header: 'Department',
          cell: (row) => row.departmentName ?? row.departmentId,
        },
        { id: 'description', header: 'Description', cell: (row) => row.description ?? '—' },
      ]}
    />
  )
}
