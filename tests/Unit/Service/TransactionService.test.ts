import { describe, expect, it } from 'vitest'
import { Lot } from '@/Entity/Lot'
import { Transaction } from '@/Entity/Transaction'
import { TransactionService } from '@/Service/TransactionService'
import { auditTrail, makeEm } from './helpers'

describe('TransactionService', () => {
  it('creates a zero income transaction and allows a legitimate historical date', () => {
    const { em, tabs } = makeEm()
    const result = new TransactionService(em).create({
      type: 'income', amount: 0, category: 'other', concept: 'Free work', date: '2020-02-29',
    })
    expect(result.ok).toBe(true)
    expect(em.transactions.find('T1')).toMatchObject({ date: '2020-02-29', amount: 0, type: 'income' })
    expect(auditTrail(tabs)).toEqual(['transaction/create/T1'])
  })

  it('rejects invalid dates, impossible signs and unsupported expense categories', () => {
    const { em, tabs } = makeEm()
    const service = new TransactionService(em)
    expect(service.create({ type: 'expense', amount: -2, category: 'mystery', concept: 'x' })).toMatchObject({ ok: false })
    expect(service.create({ type: 'income', amount: -2, category: 'job', concept: 'x' })).toMatchObject({ ok: false })
    expect(service.create({ type: 'expense', amount: -2, category: 'other', concept: 'x', date: '2025-02-29' })).toEqual({
      ok: false, error: 'transaction.dateInvalid',
    })
    expect(auditTrail(tabs)).toEqual([])
  })

  it('updates allowed fields but preserves links and omitted values', () => {
    const { em, tabs } = makeEm()
    tabs.seed('transactions', { id: 'T1', type: 'income', amount: '20', category: 'job', concept: 'Lamp', ref_type: 'job', ref_id: 'J1', client_id: 'CL1' })
    const result = new TransactionService(em).update('T1', { amount: 0, notes: 'adjusted' })
    expect(result.ok).toBe(true)
    expect(em.transactions.find('T1')).toMatchObject({ amount: 0, concept: 'Lamp', refType: 'job', refId: 'J1', clientId: 'CL1', notes: 'adjusted' })
    expect(auditTrail(tabs)).toEqual(['transaction/update/T1'])
  })

  it('prevents deleting linked purchase/job transactions and restores standalone entries', () => {
    const { em } = makeEm()
    em.transactions.save(Object.assign(new Transaction(), { id: 'T1', type: 'expense', amount: -1, category: 'other', concept: 'x' }))
    const service = new TransactionService(em)
    expect(service.delete('T1')).toMatchObject({ ok: true })
    expect(service.restore('T1')).toMatchObject({ ok: true })
    em.transactions.save(Object.assign(new Transaction(), { id: 'T2', type: 'expense', amount: -1, category: 'other', concept: 'linked' }))
    em.lots.save(Object.assign(new Lot(), { id: 'L1', transactionId: 'T2', inventoryId: 'I1' }))
    expect(service.delete('T2')).toEqual({ ok: false, error: 'transaction.hasActiveDependents' })
  })
})

