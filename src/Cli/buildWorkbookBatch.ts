import type { SheetMatrix } from '@/Repository/WorkbookRepositoryInterface'

/** Google Sheets' existing workbook adapter clears columns A through ZZ. */
const MAX_COLUMNS = 702

export interface WorkbookSheetUpdate {
  sheetId: number
  rowCount: number
  columnCount: number
  values: SheetMatrix
}

type BatchRequest =
  | { appendDimension: { sheetId: number; dimension: 'ROWS' | 'COLUMNS'; length: number } }
  | { repeatCell: {
      range: { sheetId: number; startRowIndex: number; endRowIndex: number; startColumnIndex: number; endColumnIndex: number }
      cell: Record<string, never>
      fields: 'userEnteredValue'
    } }
  | { updateCells: {
      range: { sheetId: number; startRowIndex: number; startColumnIndex: number; endColumnIndex: number }
      rows: { values: { userEnteredValue: { stringValue: string } }[] }[]
      fields: 'userEnteredValue'
    } }

/** Construct one atomic Sheets batch, preserving formatting and columns after ZZ. */
export function buildWorkbookBatch(sheets: WorkbookSheetUpdate[]): { requests: BatchRequest[] } {
  const requests: BatchRequest[] = []
  for (const sheet of sheets) {
    if (sheet.values.length === 0 || sheet.values[0].length === 0) {
      throw new Error('Cannot save a sheet without a header')
    }
    const width = sheet.values.reduce((max, row) => Math.max(max, row.length), 0)
    if (width > MAX_COLUMNS) throw new Error('Sheet exceeds the supported column range')
    if (sheet.values.length > sheet.rowCount) {
      requests.push({ appendDimension: {
        sheetId: sheet.sheetId, dimension: 'ROWS', length: sheet.values.length - sheet.rowCount,
      } })
    }
    if (width > sheet.columnCount) {
      requests.push({ appendDimension: {
        sheetId: sheet.sheetId, dimension: 'COLUMNS', length: width - sheet.columnCount,
      } })
    }
    requests.push({ repeatCell: {
      range: {
        sheetId: sheet.sheetId,
        startRowIndex: 0,
        endRowIndex: Math.max(sheet.rowCount, sheet.values.length),
        startColumnIndex: 0,
        endColumnIndex: Math.min(MAX_COLUMNS, Math.max(sheet.columnCount, width)),
      },
      cell: {},
      fields: 'userEnteredValue',
    } })
    requests.push({ updateCells: {
      range: {
        sheetId: sheet.sheetId,
        startRowIndex: 0,
        startColumnIndex: 0,
        endColumnIndex: Math.min(MAX_COLUMNS, Math.max(sheet.columnCount, width)),
      },
      rows: sheet.values.map((row) => ({
        values: row.map((value) => ({ userEnteredValue: { stringValue: value } })),
      })),
      fields: 'userEnteredValue',
    } })
  }
  return { requests }
}
