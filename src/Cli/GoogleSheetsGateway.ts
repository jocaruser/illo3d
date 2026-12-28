import type { SheetName } from '@/Config/schema'
import type { SheetMatrix } from '@/Repository/WorkbookRepositoryInterface'
import { saveWorkbookBatch, type SaveOutcome } from './saveWorkbookBatch'

interface GoogleRequest {
  request(url: string, init?: RequestInit): Promise<Response>
}

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets'

export interface SheetInfo {
  name: string
  sheetId: number
  rowCount: number
  columnCount: number
}

/** Headless Google Sheets operations used by the CLI. */
export class GoogleSheetsGateway {
  constructor(private readonly transport: GoogleRequest) {}

  async readSheetInfo(workbookId: string): Promise<SheetInfo[]> {
    const response = await this.transport.request(
      `${SHEETS_BASE}/${encodeURIComponent(workbookId)}?fields=sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)))`,
    )
    if (!response.ok) throw new Error(`Google Sheets read failed (${response.status})`)
    const payload = await response.json() as { sheets?: { properties?: {
      title?: string
      sheetId?: number
      gridProperties?: { rowCount?: number; columnCount?: number }
    } }[] }
    if (!Array.isArray(payload.sheets)) throw new Error('Invalid Google Sheets metadata')
    return payload.sheets.map(({ properties }) => {
      const name = properties?.title
      const sheetId = properties?.sheetId
      const rowCount = properties?.gridProperties?.rowCount
      const columnCount = properties?.gridProperties?.columnCount
      if (typeof name !== 'string' || typeof sheetId !== 'number' ||
          typeof rowCount !== 'number' || typeof columnCount !== 'number' ||
          !Number.isInteger(sheetId) || !Number.isInteger(rowCount) || !Number.isInteger(columnCount) ||
          rowCount <= 0 || columnCount <= 0) {
        throw new Error('Invalid Google Sheets metadata')
      }
      return { name, sheetId, rowCount, columnCount }
    })
  }

  async readSheet(workbookId: string, sheet: SheetName): Promise<SheetMatrix> {
    const range = encodeURIComponent(`'${sheet}'!A:ZZ`)
    const response = await this.transport.request(
      `${SHEETS_BASE}/${encodeURIComponent(workbookId)}/values/${range}?majorDimension=ROWS`,
    )
    if (!response.ok) throw new Error(`Google Sheets read failed (${response.status})`)
    const payload = await response.json() as { values?: SheetMatrix }
    return payload.values ?? [[]]
  }

  save<T extends { requests: readonly unknown[] }>(workbookId: string, batch: T): Promise<SaveOutcome> {
    return saveWorkbookBatch(
      (body) => this.transport.request(`${SHEETS_BASE}/${encodeURIComponent(workbookId)}:batchUpdate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      batch,
    )
  }
}
