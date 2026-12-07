import { Button } from '@mantine/core'
import { Landmark, Plus } from 'lucide-react'
import { useState } from 'react'
import { AppDrawer } from '@/components/ui/AppDrawer'
import { QueryState } from '@/components/ui/QueryState'
import { formatDateTime } from '@/utils/format'
import {
  useArchiveBankAccountMutation,
  useBankAccountsQuery,
  useSaveBankAccountMutation,
  useSetPrimaryBankAccountMutation,
  useVerifyBankAccountMutation,
} from '../hooks'
import type { EmployeeBankAccount } from '../types'
import { BankAccountForm } from './BankAccountForm'
import { ProfileEmptyPanel, ProfileSectionCard } from './ProfileSections'
import classes from '../pages/EmployeeProfilePage.module.css'

export function BankAccountsSection({ employeeId, canWrite }: { employeeId: string; canWrite: boolean }) {
  const query = useBankAccountsQuery(employeeId, true)
  const saveAccount = useSaveBankAccountMutation(employeeId)
  const setPrimary = useSetPrimaryBankAccountMutation(employeeId)
  const verify = useVerifyBankAccountMutation(employeeId)
  const archive = useArchiveBankAccountMutation(employeeId)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<EmployeeBankAccount | null>(null)

  const accounts = query.data ?? []
  const active = accounts.filter((account) => !account.archived)
  const archived = accounts.filter((account) => account.archived)
  const hasActivePrimary = active.some((account) => account.primary)

  const openForm = (account: EmployeeBankAccount | null) => {
    setEditing(account)
    setOpen(true)
  }

  return (
    <div className={classes.stack}>
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => void query.refetch()}
      >
        <ProfileSectionCard title="Bank accounts" canWrite={canWrite} onEdit={() => openForm(null)}>
          <p className={classes.listNotes}>
            Confirmed means an authorized person checked these details. Workfora does not verify the account with a bank.
          </p>
          {active.length === 0 ? (
            <ProfileEmptyPanel
              title="No active accounts"
              description={
                archived.length > 0
                  ? 'Archived accounts stay on file below.'
                  : 'Add a bank account for salary payments. The full number stays hidden.'
              }
              icon={<Landmark size={18} />}
            />
          ) : (
            <ul className={classes.list}>
              {active.map((account) => (
                <li key={account.id} className={classes.listItem}>
                  <div className={classes.historyRow}>
                    <div>
                      <p className={classes.listTitle}>
                        {account.bankName}
                        {account.primary ? <span className={classes.status}> Primary</span> : null}
                      </p>
                      <p className={classes.listMeta}>
                        {account.accountHolder} · {account.accountNumber} · {account.currency}
                      </p>
                      <p className={classes.listNotes}>
                        {account.verificationStatus === 'VERIFIED'
                          ? `Manually confirmed${account.verifiedAt ? ` ${formatDateTime(account.verifiedAt)}` : ''}`
                          : 'Awaiting confirmation'}
                      </p>
                    </div>
                    {canWrite ? (
                      <div className={classes.accountActions}>
                        <Button variant="subtle" size="compact-sm" onClick={() => openForm(account)}>
                          Edit
                        </Button>
                        {account.primary ? null : (
                          <Button
                            variant="subtle"
                            size="compact-sm"
                            loading={setPrimary.isPending}
                            onClick={() => void setPrimary.mutateAsync(account.id)}
                          >
                            Set primary
                          </Button>
                        )}
                        {account.verificationStatus === 'VERIFIED' ? null : (
                          <Button
                            variant="subtle"
                            size="compact-sm"
                            loading={verify.isPending}
                            onClick={() => void verify.mutateAsync(account.id)}
                          >
                            Confirm details
                          </Button>
                        )}
                        <Button
                          variant="subtle"
                          color="red"
                          size="compact-sm"
                          loading={archive.isPending}
                          onClick={() => void archive.mutateAsync(account.id)}
                        >
                          Archive
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {canWrite ? (
            <Button
              className={classes.sectionAction}
              variant="light"
              size="compact-sm"
              leftSection={<Plus size={14} />}
              onClick={() => openForm(null)}
            >
              Add bank account
            </Button>
          ) : null}
        </ProfileSectionCard>

        {archived.length > 0 ? (
          <section className={classes.card}>
            <div className={classes.cardHead}>
              <h2 className={classes.cardTitle}>Archived accounts</h2>
            </div>
            <ul className={classes.list}>
              {archived.map((account) => (
                <li key={account.id} className={classes.listItem}>
                  <p className={classes.listTitle}>{account.bankName}</p>
                  <p className={classes.listMeta}>
                    {account.accountHolder} · {account.accountNumber} · {account.currency}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </QueryState>

      <AppDrawer
        opened={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit bank account' : 'Add bank account'}
        size={640}
      >
        {open ? (
          <BankAccountForm
            account={editing ?? undefined}
            hasActivePrimary={hasActivePrimary}
            submitLabel={editing ? 'Save account' : 'Add account'}
            onCancel={() => setOpen(false)}
            onSubmit={async (values) => {
              const accountNumber = values.accountNumber.trim()
              await saveAccount.mutateAsync({
                accountId: editing?.id,
                payload: {
                  bankName: values.bankName.trim(),
                  accountHolder: values.accountHolder.trim(),
                  accountNumber: accountNumber || null,
                  currency: values.currency.trim().toUpperCase(),
                  primary: values.primary,
                },
              })
              setOpen(false)
            }}
          />
        ) : null}
      </AppDrawer>
    </div>
  )
}
