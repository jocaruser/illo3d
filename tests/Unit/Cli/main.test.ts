// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { parseCommand, run } from '@/Cli/main'
import { SHEET_HEADERS, SHEET_NAMES, type SheetName } from '@/Config/schema'

describe('CLI command parsing', () => {
  it('prints help and version without requiring Drive credentials', async () => {
    expect(await run(['--help'], {})).toBe(0)
    expect(await run(['--version'], {})).toBe(0)
  })

  it('parses bot identity and shop inspection commands without mutation options', () => {
    expect(parseCommand(['auth', 'status'])).toEqual({ resource: 'auth', action: 'status' })
    expect(parseCommand(['shop', 'inspect'])).toEqual({ resource: 'shop', action: 'inspect' })
    expect(() => parseCommand(['shop', 'inspect', '--write'])).toThrow('Supported commands')
  })

  it('rejects invalid command syntax before requiring credentials', async () => {
    expect(await run(['pieces', 'status', 'P1', 'invalid'], {})).toBe(2)
  })

  it('requires a value after a client option', () => {
    expect(() => parseCommand(['clients', 'create', '--name'])).toThrow('--name requires a value')
  })

  it('rejects unknown status values instead of silently casting them', () => {
    expect(() => parseCommand(['pieces', 'status', 'PI1', 'broken'])).toThrow('Supported commands')
  })

  it('keeps job payment side effects opt-in', () => {
    expect(parseCommand(['jobs', 'status', 'JB1', 'paid'])).toMatchObject({
      resource: 'jobs', createIncomeTransaction: false,
    })
    expect(parseCommand(['jobs', 'status', 'JB1', 'paid', '--create-income']))
      .toMatchObject({ createIncomeTransaction: true })
  })

  it('parses partial CRUD updates and rejects an empty patch', () => {
    expect(parseCommand(['clients', 'update', 'CL1', '--email', 'new@example.com'])).toEqual({
      resource: 'clients', action: 'update', id: 'CL1', input: { email: 'new@example.com' },
    })
    expect(() => parseCommand(['clients', 'update', 'CL1'])).toThrow('at least one field')
  })

  it('parses list/get and preserves a zero numeric value', () => {
    expect(parseCommand(['pieces', 'list', '--all'])).toEqual({
      resource: 'pieces', action: 'list', includeInactive: true,
    })
    expect(parseCommand(['pieces', 'get', 'P1'])).toEqual({
      resource: 'pieces', action: 'get', id: 'P1',
    })
    expect(parseCommand(['pieces', 'update', 'P1', '--price', '0'])).toEqual({
      resource: 'pieces', action: 'update', id: 'P1', input: { price: 0 },
    })
  })

  it('parses purchase line options and rejects unrelated side-effect flags', () => {
    expect(parseCommand([
      'purchases', 'create', '--category', 'filament', '--add-to-inventory',
      '--line-existing', 'INV1,100,20', '--line-new', 'PLA,filament,100,10',
    ])).toMatchObject({
      resource: 'purchases', action: 'create', input: {
        addToInventory: true,
        lines: [
          { mode: 'existing', inventoryId: 'INV1', quantity: 100, amount: 20 },
          { mode: 'new', name: 'PLA', type: 'filament', quantity: 100, amount: 10 },
        ],
      },
    })
    expect(() => parseCommand(['jobs', 'status', 'J1', 'paid', '--unknown'])).toThrow('jobs status accepts')
  })

  it('rejects duplicate or unsupported update fields before connecting', () => {
    expect(() => parseCommand(['pieces', 'update', 'P1', '--price', '2', '--clear-price']))
      .toThrow('conflicts')
    expect(() => parseCommand(['clients', 'update', 'CL1', '--unknown-field', 'x']))
      .toThrow('Unsupported field')
  })
})

describe('CLI Google Drive entry point', () => {
  const env = {
    GOOGLE_APPLICATION_CREDENTIALS: '/secrets/coco.json',
    ILLO3D_SHOP_FOLDER_ID: 'shop-folder',
  }

  function fakeGoogle() {
    const calls: { url: string; init?: RequestInit }[] = []
    const fetcher = vi.fn(async (url: string, init?: RequestInit): Promise<Response> => {
      calls.push({ url, init })
      const parsed = new URL(url)
      if (parsed.pathname === '/drive/v3/files' && parsed.searchParams.has('q')) {
        return new Response(JSON.stringify({ files: [{ id: 'metadata-file' }] }))
      }
      if (parsed.pathname === '/drive/v3/files/metadata-file') {
        return new Response(JSON.stringify({
          app: 'illo3d', version: '3.0.0', spreadsheetId: 'shop-book',
          createdAt: '2026-01-01', createdBy: 'owner@example.test',
        }))
      }
      if (parsed.pathname === '/drive/v3/files/shop-folder') {
        return new Response(JSON.stringify({ name: 'Coco shop' }))
      }
      if (parsed.pathname === '/v4/spreadsheets/shop-book') {
        return new Response(JSON.stringify({ sheets: SHEET_NAMES.map((name, sheetId) => ({
          properties: { title: name, sheetId, gridProperties: { rowCount: 100, columnCount: 30 } },
        })) }))
      }
      if (parsed.pathname.startsWith('/v4/spreadsheets/shop-book/values/')) {
        const range = decodeURIComponent(parsed.pathname.split('/values/')[1] ?? '')
        const match = /^'([^']+)'!A:ZZ$/.exec(range)
        const sheet = match?.[1] as SheetName | undefined
        if (!sheet || !SHEET_NAMES.includes(sheet)) return new Response(null, { status: 404 })
        return new Response(JSON.stringify({ values: [SHEET_HEADERS[sheet]] }))
      }
      if (parsed.pathname === '/v4/spreadsheets/shop-book:batchUpdate') {
        return new Response(JSON.stringify({ spreadsheetId: 'shop-book' }))
      }
      return new Response(null, { status: 404 })
    })
    const createAuth = vi.fn(() => ({
      getCredentials: async () => ({ client_email: 'coco-bot@example.test' }),
      getClient: async () => ({ getAccessToken: async () => ({ token: 'service-account-token' }) }),
    }))
    return { calls, fetcher, createAuth }
  }

  it('authenticates, reads the Google shop, attributes audit rows to the bot and saves a client', async () => {
    const google = fakeGoogle()
    const exitCode = await run(['clients', 'create', '--name', 'Coco client'], env, google)
    const save = google.calls.find(({ url, init }) => url.includes(':batchUpdate') && init?.method === 'POST')
    const authorizationHeaders = google.calls.map(({ init }) => new Headers(init?.headers).get('Authorization'))

    expect(exitCode).toBe(0)
    expect(google.createAuth).toHaveBeenCalledWith('/secrets/coco.json', expect.any(Array))
    expect(authorizationHeaders).toContain('Bearer service-account-token')
    expect(google.fetcher.mock.calls.some(([url]) => url.includes('/drive/v3/files?'))).toBe(true)
    expect(save).toBeDefined()
    expect(String(save?.init?.body)).toContain('coco-bot@example.test')
    expect(google.fetcher).toHaveBeenCalledTimes(16)
  })

  it('returns a read error and never attempts a batch write when Sheets denies access', async () => {
    const google = fakeGoogle()
    google.fetcher.mockImplementation(async (url: string): Promise<Response> => {
      if (url.includes('/values/')) return new Response(null, { status: 403 })
      return (await fakeGoogle().fetcher(url))
    })
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true)
    const error = vi.spyOn(process.stderr, 'write').mockImplementation(() => true)
    try {
      const exitCode = await run(['clients', 'list'], env, google)
      expect(exitCode).toBe(2)
      expect(google.fetcher.mock.calls.some(([url]) => url.includes(':batchUpdate'))).toBe(false)
      expect(error.mock.calls.flat().join(' ')).toContain('Google Sheets read failed (403)')
    } finally {
      write.mockRestore()
      error.mockRestore()
    }
  })
})
