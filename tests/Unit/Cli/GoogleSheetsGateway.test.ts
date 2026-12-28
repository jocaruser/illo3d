// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { GoogleSheetsGateway } from '@/Cli/GoogleSheetsGateway'

describe('Google Sheets gateway', () => {
  it('reads sheet IDs and grid sizes before constructing a save', async () => {
    const request = vi.fn(async () => new Response(JSON.stringify({ sheets: [
      { properties: { title: 'pieces', sheetId: 7, gridProperties: { rowCount: 20, columnCount: 8 } } },
    ] })))
    const gateway = new GoogleSheetsGateway({ request })

    expect(await gateway.readSheetInfo('book')).toEqual([
      { name: 'pieces', sheetId: 7, rowCount: 20, columnCount: 8 },
    ])
  })

  it('rejects sheet metadata that cannot identify a grid', async () => {
    const gateway = new GoogleSheetsGateway({
      request: async () => new Response(JSON.stringify({ sheets: [{ properties: { title: 'pieces' } }] })),
    })
    await expect(gateway.readSheetInfo('book')).rejects.toThrow('Invalid Google Sheets metadata')
  })

  it('reads a named sheet as a matrix', async () => {
    const request = vi.fn(async (_url: string, _init?: RequestInit) =>
      new Response(JSON.stringify({ values: [['id'], ['P1']] })),
    )
    const gateway = new GoogleSheetsGateway({ request })

    expect(await gateway.readSheet('book', 'pieces')).toEqual([['id'], ['P1']])
    expect(request.mock.calls[0][0]).toContain('/spreadsheets/book/values/')
    expect(decodeURIComponent(request.mock.calls[0][0])).toContain("'pieces'!A:ZZ")
  })

  it('does not silently turn a failed read into an empty sheet', async () => {
    const gateway = new GoogleSheetsGateway({
      request: async () => new Response(null, { status: 403 }),
    })

    await expect(gateway.readSheet('book', 'pieces')).rejects.toThrow('Google Sheets read failed (403)')
  })

  it('posts a batch and preserves an unknown outcome after a network interruption', async () => {
    const request = vi.fn(async () => { throw new Error('connection lost') })
    const gateway = new GoogleSheetsGateway({ request })

    expect(await gateway.save('book', { requests: [{ updateCells: {} }] }))
      .toEqual({ ok: false, outcome: 'outcome_unknown' })
    expect(request).toHaveBeenCalledOnce()
  })
})
