import type { SheetName } from '@/Config/schema'
import { buildWorkbookBatch } from './buildWorkbookBatch'
import type { OpenedShop } from './openShop'
import type { SaveOutcome } from './saveWorkbookBatch'

export interface WorkbookBatchSaver {
  save(workbookId: string, batch: { requests: readonly unknown[] }): Promise<SaveOutcome>
}

/** Persist all changed tabs, including audit entries, in one Sheets request. */
export async function saveShop(shop: OpenedShop, saver: WorkbookBatchSaver): Promise<SaveOutcome> {
  const changedSheets = shop.tabs.changedSheets()
  const updates = changedSheets.map((name: SheetName) => {
    const info = shop.sheetInfo.find((sheet) => sheet.name === name)
    if (info === undefined) throw new Error(`Missing sheet metadata: ${name}`)
    return { sheetId: info.sheetId, rowCount: info.rowCount, columnCount: info.columnCount,
      values: shop.tabs.getTab(name) }
  })
  return saver.save(shop.workbookId, buildWorkbookBatch(updates))
}
