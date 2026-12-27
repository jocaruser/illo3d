import { describe, expect, it } from 'vitest'
import { executeCommand } from '@/Cli/executeCommand'
import { InventoryItem } from '@/Entity/InventoryItem'
import { PieceItem } from '@/Entity/PieceItem'
import { createTestEm, FakeTabs } from '../helpers/workbookTestBed'

function shop() {
  const tabs = new FakeTabs()
  tabs.seed('clients', { id: 'CL1', name: 'Customer' })
  tabs.seed('jobs', { id: 'J1', client_id: 'CL1', description: 'Print', status: 'draft' })
  tabs.seed('pieces', { id: 'P1', job_id: 'J1', name: 'Part', price: '0', units: '1' })
  return createTestEm(tabs)
}

describe('CLI job status operations', () => {
  it('pays a zero-priced job and optionally creates a linked income transaction', () => {
    const em = shop()
    const result = executeCommand(em, {
      resource: 'jobs', action: 'status', id: 'J1', status: 'paid',
      createIncomeTransaction: true,
    })

    expect(result.ok).toBe(true)
    expect(em.jobs.find('J1')?.status).toBe('paid')
    expect(em.transactions.findAll()).toMatchObject([{ amount: 0, refType: 'job', refId: 'J1' }])
    expect(em.auditLog.findAll().map((entry) => entry.actor)).toEqual([
      'test@example.com', 'test@example.com',
    ])
  })

  it('pays without creating an income transaction when explicitly requested', () => {
    const em = shop()
    const result = executeCommand(em, {
      resource: 'jobs', action: 'status', id: 'J1', status: 'paid',
      createIncomeTransaction: false,
    })

    expect(result.ok).toBe(true)
    expect(em.jobs.find('J1')?.status).toBe('paid')
    expect(em.transactions.findAll()).toHaveLength(0)
  })

  it('reports an unknown job without changing the shop', () => {
    const em = shop()
    expect(executeCommand(em, {
      resource: 'jobs', action: 'status', id: 'missing', status: 'paid',
      createIncomeTransaction: false,
    })).toEqual({ ok: false, error: 'jobs.jobNotFound' })
    expect(em.auditLog.findAll()).toHaveLength(0)
  })
})

describe('CLI client operations', () => {
  it('creates a client through the shared service and records the actor', () => {
    const em = shop()
    const result = executeCommand(em, {
      resource: 'clients', action: 'create', input: { name: ' New client ' },
    })

    expect(result.ok).toBe(true)
    expect(em.clients.findAll().map((client) => client.name)).toContain('New client')
    expect(em.auditLog.findAll()).toMatchObject([{ actor: 'test@example.com', entityName: 'client' }])
  })
})

describe('CLI piece status operations', () => {
  it('deducts materials when explicitly requested', () => {
    const em = shop()
    em.inventory.save(Object.assign(new InventoryItem(), {
      id: 'I1', name: 'Material', qtyCurrent: 5,
    }))
    em.pieceItems.save(Object.assign(new PieceItem(), {
      id: 'PI1', pieceId: 'P1', inventoryId: 'I1', quantity: 2,
    }))

    const result = executeCommand(em, {
      resource: 'pieces', action: 'status', id: 'P1', status: 'done',
      decrementInventory: true,
    })

    expect(result.ok).toBe(true)
    expect(em.inventory.find('I1')?.qtyCurrent).toBe(3)
    expect(em.pieces.find('P1')?.status).toBe('done')
  })
})
