// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { parseCommand, run } from '@/Cli/main'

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
