import { describe, expect, it } from 'vitest'
import { SnapshotTabAccess } from '@/Cli/SnapshotTabAccess'
import { emptyTabs } from '@/Store/workbookStore'

describe('CLI workbook snapshot', () => {
  it('isolates mutations from the loaded snapshot and tracks changed sheets', () => {
    const loaded = emptyTabs()
    const originalLength = loaded.clients.length
    const tabs = new SnapshotTabAccess(loaded)

    tabs.mutateTab('clients', (matrix) => [...matrix, ['CL1', 'A']])
    tabs.mutateTab('clients', (matrix) => [...matrix, ['CL2', 'B']])
    tabs.mutateTab('jobs', (matrix) => [...matrix, ['J1']])

    expect(loaded.clients).toHaveLength(originalLength)
    expect(tabs.getTab('clients')).toHaveLength(originalLength + 2)
    expect(tabs.changedSheets()).toEqual(['clients', 'jobs'])
  })
})
