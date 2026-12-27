// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { saveWorkbookBatch } from '@/Cli/saveWorkbookBatch'

const batch = { requests: [{ updateCells: {} }] }

describe('CLI save outcome', () => {
  it('reports a successful save only after a successful response', async () => {
    const send = vi.fn(async () => ({ status: 200 }))
    expect(await saveWorkbookBatch(send, batch)).toEqual({ ok: true, outcome: 'saved' })
    expect(send).toHaveBeenCalledOnce()
  })

  it('reports a rejected request as not saved', async () => {
    expect(await saveWorkbookBatch(async () => ({ status: 400 }), batch))
      .toEqual({ ok: false, outcome: 'not_saved' })
  })

  it('reports a server failure as an unknown outcome', async () => {
    expect(await saveWorkbookBatch(async () => ({ status: 503 }), batch))
      .toEqual({ ok: false, outcome: 'outcome_unknown' })
  })

  it('does not retry after an interrupted request', async () => {
    const send = vi.fn(async () => { throw new Error('network interrupted') })
    expect(await saveWorkbookBatch(send, batch)).toEqual({ ok: false, outcome: 'outcome_unknown' })
    expect(send).toHaveBeenCalledOnce()
  })

  it('does not send an empty batch', async () => {
    const send = vi.fn(async () => ({ status: 200 }))
    expect(await saveWorkbookBatch(send, { requests: [] })).toEqual({ ok: true, outcome: 'no_changes' })
    expect(send).not.toHaveBeenCalled()
  })
})
