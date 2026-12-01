export interface BulkSettlement {
  succeededIds: string[]
  failures: string[]
}

export async function settleBulk(
  jobs: Array<{ id: string; label: string; run: () => Promise<void> }>,
  message: (error: unknown) => string,
): Promise<BulkSettlement> {
  const succeededIds: string[] = []
  const failures: string[] = []
  for (const job of jobs) {
    try {
      await job.run()
      succeededIds.push(job.id)
    } catch (error) {
      failures.push(`${job.label}: ${message(error)}`)
    }
  }
  return { succeededIds, failures }
}

export function bulkOutcomeNotice(options: {
  action: string
  pastVerb: string
  singular: string
  plural: string
  result: BulkSettlement
  failFallback: string
}): { color: 'green' | 'red' | 'yellow'; message: string } {
  const { action, pastVerb, singular, plural, result, failFallback } = options
  const succeeded = result.succeededIds.length
  const failed = result.failures.length
  if (failed === 0) {
    return {
      color: 'green',
      message: succeeded === 1 ? `${singular} ${action}` : `${succeeded} ${plural} ${action}`,
    }
  }
  if (succeeded === 0) {
    return {
      color: 'red',
      message: result.failures[0] ?? failFallback,
    }
  }
  return {
    color: 'yellow',
    message: `${pastVerb} ${succeeded}. ${failed} could not be ${action}.`,
  }
}
