// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { saveShop } from '@/Cli/saveShop'
import { SnapshotTabAccess } from '@/Cli/SnapshotTabAccess'
import { emptyTabs } from '@/Store/workbookStore'

describe('saving a CLI shop', () => {
  it('submits changed business and audit sheets in one batch', async () => {
    const tabs = new SnapshotTabAccess(emptyTabs())
    tabs.mutateTab('clients', (matrix) => [...matrix, ['CL1', 'A']])
    tabs.mutateTab('audit_log', (matrix) => [...matrix, ['AL1']])
    const save = vi.fn(async (_id: string, _batch: { requests: readonly unknown[] }) =>
      ({ ok: true as const, outcome: 'saved' as const }),
    )

    const result = await saveShop({
      workbookId: 'book', tabs,
      sheetInfo: [
        { name: 'clients', sheetId: 1, rowCount: 20, columnCount: 30 },
        { name: 'audit_log', sheetId: 2, rowCount: 20, columnCount: 30 },
      ],
    }, { save })

    expect(result).toEqual({ ok: true, outcome: 'saved' })
    expect(save).toHaveBeenCalledOnce()
    expect(save.mock.calls[0][1].requests).toHaveLength(4)
  })

  it('refuses to write when changed-sheet metadata is missing', async () => {
    const tabs = new SnapshotTabAccess(emptyTabs())
    tabs.mutateTab('clients', (matrix) => [...matrix, ['CL1', 'A']])
    const save = vi.fn()

    await expect(saveShop({ workbookId: 'book', tabs, sheetInfo: [] }, { save }))
      .rejects.toThrow('Missing sheet metadata: clients')
    expect(save).not.toHaveBeenCalled()
  })
})
