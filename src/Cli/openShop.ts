import { SHEET_NAMES, type SheetName } from '@/Config/schema'
import type { FolderRepositoryInterface } from '@/Repository/FolderRepositoryInterface'
import { normalizeMatrix } from '@/Repository/Matrix'
import type { SheetMatrix } from '@/Repository/WorkbookRepositoryInterface'
import { ShopValidationService } from '@/Service/ShopValidationService'
import type { WorkbookTabs } from '@/Store/workbookStore'
import { SnapshotTabAccess } from './SnapshotTabAccess'
import type { GoogleSheetsGateway, SheetInfo } from './GoogleSheetsGateway'

type FolderReader = Pick<FolderRepositoryInterface, 'readMetadata' | 'getFolderName'>
type SheetsReader = Pick<GoogleSheetsGateway, 'readSheetInfo' | 'readSheet'>

export interface OpenedShop {
  workbookId: string
  tabs: SnapshotTabAccess
  sheetInfo: SheetInfo[]
}

/** Validate metadata and every header before allowing any CLI mutation. */
export async function openShop(
  folderId: string,
  drive: FolderReader,
  sheets: SheetsReader,
): Promise<OpenedShop> {
  let infoPromise: Promise<SheetInfo[]> | undefined
  const matrices = new Map<SheetName, Promise<SheetMatrix>>()
  const info = (workbookId: string): Promise<SheetInfo[]> => {
    infoPromise ??= sheets.readSheetInfo(workbookId)
    return infoPromise
  }
  const read = (workbookId: string, sheet: SheetName): Promise<SheetMatrix> => {
    let pending = matrices.get(sheet)
    if (pending === undefined) {
      pending = sheets.readSheet(workbookId, sheet)
      matrices.set(sheet, pending)
    }
    return pending
  }
  const validation = new ShopValidationService(drive, {
    getSheetNames: async (id) => (await info(id)).map((item) => item.name),
    getHeaderRow: async (id, sheet) => (await read(id, sheet))[0] ?? [],
  })
  const result = await validation.validateShopFolder(folderId)
  if (!result.ok) throw new Error(`Shop validation failed: ${result.error}`)

  const workbookId = result.shop.spreadsheetId
  const sheetInfo = await info(workbookId)
  const selected = SHEET_NAMES.map((name) => sheetInfo.filter((item) => item.name === name))
  if (selected.some((entries) => entries.length !== 1) ||
      new Set(selected.map((entries) => entries[0].sheetId)).size !== SHEET_NAMES.length) {
    throw new Error('Invalid Google Sheets metadata')
  }
  const pairs = await Promise.all(SHEET_NAMES.map(async (sheet) =>
    [sheet, normalizeMatrix(sheet, await read(workbookId, sheet))] as const,
  ))
  return { workbookId, sheetInfo, tabs: new SnapshotTabAccess(Object.fromEntries(pairs) as WorkbookTabs) }
}
