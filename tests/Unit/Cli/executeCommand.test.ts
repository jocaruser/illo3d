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

  it('updates only supplied client fields and lists active records as JSON data', () => {
    const em = shop()
    const updated = executeCommand(em, {
      resource: 'clients', action: 'update', id: 'CL1', input: { email: 'new@example.com' },
    })
    expect(updated).toMatchObject({ ok: true, client: { name: 'Customer', email: 'new@example.com' } })
    expect(executeCommand(em, { resource: 'clients', action: 'list' })).toMatchObject({
      ok: true, data: [{ id: 'CL1', name: 'Customer', email: 'new@example.com' }],
    })
  })

  it('rejects a job create with a missing client before appending audit entries', () => {
    const em = shop()
    expect(executeCommand(em, {
      resource: 'jobs', action: 'create', input: { clientId: 'missing', description: 'Print' },
    })).toEqual({ ok: false, error: 'jobs.validation.clientRequired' })
    expect(em.jobs.findAll()).toHaveLength(1)
    expect(em.auditLog.findAll()).toHaveLength(0)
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

  it('records an inventory purchase as expense, stock increment, and linked lot', () => {
    const em = shop()
    const result = executeCommand(em, {
      resource: 'purchases', action: 'create', input: {
        category: 'filament', addToInventory: true,
        lines: [{ mode: 'new', name: 'PLA', type: 'filament', quantity: 100, amount: 25 }],
      },
    })
    expect(result.ok).toBe(true)
    expect(em.transactions.find('T1')).toMatchObject({ type: 'expense', amount: -25, category: 'filament' })
    expect(em.inventory.find('INV1')).toMatchObject({ name: 'PLA', qtyCurrent: 100 })
    expect(em.lots.find('L1')).toMatchObject({ inventoryId: 'INV1', transactionId: 'T1', quantity: 100, amount: 25 })
  })

  it('runs material-line CRUD with duplicate and reference guards', () => {
    const em = shop()
    em.inventory.save(Object.assign(new InventoryItem(), { id: 'INV1', name: 'PLA', qtyCurrent: 5 }))
    const created = executeCommand(em, {
      resource: 'piece-items', action: 'create', input: { pieceId: 'P1', inventoryId: 'INV1', quantity: 2 },
    })
    expect(created).toMatchObject({ ok: true, item: { id: 'PI1', quantity: 2 } })
    expect(executeCommand(em, {
      resource: 'piece-items', action: 'update', id: 'PI1', input: { quantity: 0.5 },
    })).toMatchObject({ ok: true, item: { inventoryId: 'INV1', quantity: 0.5 } })
    expect(executeCommand(em, {
      resource: 'piece-items', action: 'update', id: 'PI1', input: { inventoryId: 'missing' },
    })).toEqual({ ok: false, error: 'inventoryDetail.notFound' })
    expect(executeCommand(em, { resource: 'piece-items', action: 'delete', id: 'PI1' })).toMatchObject({ ok: true })
    expect(executeCommand(em, { resource: 'piece-items', action: 'restore', id: 'PI1' })).toMatchObject({ ok: true })
  })

  it('runs inventory, note, transaction, tag, and audit operations through shared services', () => {
    const em = shop()
    expect(executeCommand(em, {
      resource: 'inventory', action: 'create', input: { name: 'PETG', type: 'filament', qtyCurrent: 0 },
    })).toMatchObject({ ok: true, item: { id: 'INV1', qtyCurrent: 0 } })
    expect(executeCommand(em, {
      resource: 'inventory', action: 'update', id: 'INV1', input: { colour: '#123456' },
    })).toMatchObject({ ok: true, item: { name: 'PETG', colour: '#123456' } })

    expect(executeCommand(em, {
      resource: 'notes', action: 'create', input: { entityType: 'client', entityId: 'CL1', body: 'Hello @J1', severity: 'info' },
    })).toMatchObject({ ok: true, note: { referencedEntityIds: 'J1' } })
    expect(executeCommand(em, { resource: 'notes', action: 'update', id: 'CN1', input: { severity: 'warning' } }))
      .toMatchObject({ ok: true, note: { body: 'Hello @J1', severity: 'warning' } })
    expect(executeCommand(em, { resource: 'notes', action: 'archive', id: 'CN1' })).toMatchObject({ ok: true })
    expect(executeCommand(em, { resource: 'notes', action: 'restore', id: 'CN1' })).toMatchObject({ ok: true })

    expect(executeCommand(em, {
      resource: 'transactions', action: 'create', input: { type: 'income', amount: 0, category: 'other', concept: 'Free' },
    })).toMatchObject({ ok: true, transaction: { id: 'T1', amount: 0 } })
    expect(executeCommand(em, { resource: 'transactions', action: 'update', id: 'T1', input: { notes: 'updated' } }))
      .toMatchObject({ ok: true, transaction: { amount: 0, notes: 'updated' } })
    expect(executeCommand(em, { resource: 'transactions', action: 'delete', id: 'T1' })).toMatchObject({ ok: true })
    expect(executeCommand(em, { resource: 'transactions', action: 'restore', id: 'T1' })).toMatchObject({ ok: true })

    expect(executeCommand(em, { resource: 'tags', action: 'create', input: { name: 'Priority' } }))
      .toMatchObject({ ok: true, tag: { id: 'TG1' } })
    expect(executeCommand(em, {
      resource: 'tag-links', action: 'create', input: { tagId: 'TG1', entityType: 'client', entityId: 'CL1' },
    })).toMatchObject({ ok: true, link: { entityId: 'CL1' } })
    expect(executeCommand(em, { resource: 'tags', action: 'delete', id: 'TG1' }))
      .toEqual({ ok: false, error: 'tag.hasActiveLinks' })
    expect(executeCommand(em, { resource: 'tag-links', action: 'delete', id: 'TL1' })).toMatchObject({ ok: true })
    expect(executeCommand(em, { resource: 'tags', action: 'archive', id: 'TG1' })).toMatchObject({ ok: true })
    expect(executeCommand(em, { resource: 'tags', action: 'restore', id: 'TG1' })).toMatchObject({ ok: true })
    expect(executeCommand(em, { resource: 'audit', action: 'list' })).toMatchObject({ ok: true, data: expect.any(Array) })
  })
})
