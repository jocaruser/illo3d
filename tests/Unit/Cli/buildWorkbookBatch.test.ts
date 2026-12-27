// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { buildWorkbookBatch } from '@/Cli/buildWorkbookBatch'

describe('atomic workbook update', () => {
  it('grows a sheet and writes raw strings while clearing unused cells in one batch', () => {
    const result = buildWorkbookBatch([{
      sheetId: 7,
      rowCount: 1,
      columnCount: 1,
      values: [['id', 'price'], ['P1', '0']],
    }])

    expect(result).toEqual({ requests: [
      { appendDimension: { sheetId: 7, dimension: 'ROWS', length: 1 } },
      { appendDimension: { sheetId: 7, dimension: 'COLUMNS', length: 1 } },
      { repeatCell: {
        range: { sheetId: 7, startRowIndex: 0, endRowIndex: 2, startColumnIndex: 0, endColumnIndex: 2 },
        cell: {}, fields: 'userEnteredValue',
      } },
      { updateCells: {
        range: { sheetId: 7, startRowIndex: 0, startColumnIndex: 0, endColumnIndex: 2 },
        rows: [
          { values: [{ userEnteredValue: { stringValue: 'id' } }, { userEnteredValue: { stringValue: 'price' } }] },
          { values: [{ userEnteredValue: { stringValue: 'P1' } }, { userEnteredValue: { stringValue: '0' } }] },
        ],
        fields: 'userEnteredValue',
      } },
    ] })
  })

  it('rejects an empty sheet instead of erasing its header', () => {
    expect(() => buildWorkbookBatch([{ sheetId: 7, rowCount: 10, columnCount: 10, values: [] }]))
      .toThrow('Cannot save a sheet without a header')
  })
})
