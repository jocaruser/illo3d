// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { parseCommand } from '@/Cli/main'

describe('CLI command parsing', () => {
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
})
