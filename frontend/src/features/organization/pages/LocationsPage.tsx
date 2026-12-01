import { ReadOnlyResourcePage } from '@/components/list'
import { useLocationsQuery } from '../hooks'

export default function LocationsPage() {
  const query = useLocationsQuery()
  return (
    <ReadOnlyResourcePage
      title="Locations"
      description="Offices and work locations"
      query={query}
      getRowId={(row) => row.id}
      columns={[
        { id: 'name', header: 'Name', cell: (row) => row.name },
        { id: 'city', header: 'City', cell: (row) => row.city ?? '—' },
        { id: 'country', header: 'Country', cell: (row) => row.country ?? '—' },
        { id: 'timezone', header: 'Timezone', cell: (row) => row.timezone },
      ]}
    />
  )
}
