export type SaveOutcome =
  | { ok: true; outcome: 'saved' | 'no_changes' }
  | { ok: false; outcome: 'not_saved' | 'outcome_unknown' }

/** Never retry an interrupted write: the server may already have applied it. */
export async function saveWorkbookBatch<T extends { requests: readonly unknown[] }>(
  send: (batch: T) => Promise<{ status: number }>,
  batch: T,
): Promise<SaveOutcome> {
  if (batch.requests.length === 0) return { ok: true, outcome: 'no_changes' }
  try {
    const response = await send(batch)
    if (response.status >= 200 && response.status < 300) {
      return { ok: true, outcome: 'saved' }
    }
    if ([400, 401, 403, 404].includes(response.status)) {
      return { ok: false, outcome: 'not_saved' }
    }
    return { ok: false, outcome: 'outcome_unknown' }
  } catch {
    return { ok: false, outcome: 'outcome_unknown' }
  }
}
