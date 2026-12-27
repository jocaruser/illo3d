// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { openShop } from '@/Cli/openShop'
import { SHEET_NAMES, type SheetName } from '@/Config/schema'
import { emptyTabs } from '@/Store/workbookStore'

function fixture() {
  const tabs = emptyTabs()
  const drive = {
    readMetadata: vi.fn(async () => ({ kind: 'present' as const, metadata: {
      app: 'illo3d' as const, version: '3.0.0', spreadsheetId: 'book',
      createdAt: '2026-01-01', createdBy: 'owner@example.test',
    } })),
    getFolderName: vi.fn(async () => 'Test shop'),
  }
  const sheets = {
    readSheetInfo: vi.fn(async () => SHEET_NAMES.map((name, sheetId) => ({
      name, sheetId, rowCount: 100, columnCount: 30,
    }))),
    readSheet: vi.fn(async (_workbookId: string, sheet: SheetName) => tabs[sheet]),
  }
  return { tabs, drive, sheets }
}

describe('opening a CLI shop', () => {
  it('validates the shop before returning an isolated workbook snapshot', async () => {
    const { tabs, drive, sheets } = fixture()
    const opened = await openShop('folder', drive, sheets)

    expect(opened.workbookId).toBe('book')
    opened.tabs.mutateTab('clients', (matrix) => [...matrix, ['CL1']])
    expect(tabs.clients).toHaveLength(1)
    expect(opened.tabs.changedSheets()).toEqual(['clients'])
  })

  it('refuses a workbook with a damaged header', async () => {
    const { tabs, drive, sheets } = fixture()
    tabs.jobs = [['unexpected']]

    await expect(openShop('folder', drive, sheets)).rejects.toThrow('Shop validation failed: structure')
  })
})
