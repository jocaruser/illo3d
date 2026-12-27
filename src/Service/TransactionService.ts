import {
  EXPENSE_CATEGORIES,
  Transaction,
  type TransactionType,
} from '@/Entity/Transaction'
import type { EntityManager } from '@/Repository/EntityManager'
import { isoDay } from './Clock'

export interface CreateTransactionInput {
  date?: string
  type: TransactionType
  amount: number
  category: string
  concept: string
  clientId?: string
  notes?: string
}

export type TransactionPatch = Partial<CreateTransactionInput>
export type TransactionServiceResult =
  | { ok: true; transaction: Transaction }
  | { ok: false; error: string }

export class TransactionService {
  constructor(private readonly em: EntityManager) {}

  create(input: CreateTransactionInput): TransactionServiceResult {
    if (input.date === '') return { ok: false, error: 'transaction.dateInvalid' }
    const invalid = validate(input)
    if (invalid !== null) return { ok: false, error: invalid }
    const transaction = new Transaction()
    transaction.id = this.em.transactions.nextId()
    transaction.date = input.date ?? isoDay(this.em.clock)
    transaction.type = input.type
    transaction.amount = input.amount
    transaction.category = input.category
    transaction.concept = input.concept.trim()
    transaction.clientId = input.clientId ?? ''
    transaction.notes = input.notes ?? ''
    this.em.transactions.save(transaction)
    return { ok: true, transaction }
  }

  update(id: string, patch: TransactionPatch): TransactionServiceResult {
    if (patch.date === '') return { ok: false, error: 'transaction.dateInvalid' }
    const transaction = this.em.transactions.find(id)
    if (transaction === null) return { ok: false, error: 'errors.actionFailed' }
    const candidate: CreateTransactionInput = {
      date: patch.date ?? transaction.date,
      type: patch.type ?? transaction.type,
      amount: patch.amount ?? transaction.amount ?? Number.NaN,
      category: patch.category ?? transaction.category,
      concept: patch.concept ?? transaction.concept,
      clientId: patch.clientId ?? transaction.clientId,
      notes: patch.notes ?? transaction.notes,
    }
    const invalid = validate(candidate)
    if (invalid !== null) return { ok: false, error: invalid }
    transaction.date = candidate.date ?? transaction.date
    transaction.type = candidate.type
    transaction.amount = candidate.amount
    transaction.category = candidate.category
    transaction.concept = candidate.concept.trim()
    transaction.clientId = candidate.clientId ?? ''
    transaction.notes = candidate.notes ?? ''
    this.em.transactions.save(transaction)
    return { ok: true, transaction }
  }

  delete(id: string): TransactionServiceResult {
    const transaction = this.em.transactions.find(id)
    if (transaction === null) return { ok: false, error: 'errors.actionFailed' }
    if (transaction.refType === 'job' || this.em.lots.findActiveByTransaction(id).length > 0) {
      return { ok: false, error: 'transaction.hasActiveDependents' }
    }
    transaction.deleted = 'true'
    this.em.transactions.save(transaction)
    return { ok: true, transaction }
  }

  archive(id: string): TransactionServiceResult {
    const transaction = this.em.transactions.find(id)
    if (transaction === null) return { ok: false, error: 'errors.actionFailed' }
    if (transaction.refType === 'job' || this.em.lots.findActiveByTransaction(id).length > 0) {
      return { ok: false, error: 'transaction.hasActiveDependents' }
    }
    transaction.archived = 'true'
    this.em.transactions.save(transaction)
    return { ok: true, transaction }
  }

  restore(id: string): TransactionServiceResult {
    const transaction = this.em.transactions.find(id)
    if (transaction === null) return { ok: false, error: 'errors.actionFailed' }
    transaction.archived = ''
    transaction.deleted = ''
    this.em.transactions.save(transaction)
    return { ok: true, transaction }
  }
}

function validate(input: CreateTransactionInput): string | null {
  if (input.type !== 'income' && input.type !== 'expense') return 'errors.actionFailed'
  if (!Number.isFinite(input.amount) || (input.type === 'expense' ? input.amount >= 0 : input.amount < 0)) {
    return 'expenseTransactionDetail.amountInvalid'
  }
  if (input.concept.trim() === '' || input.category.trim() === '') return 'purchase.validation.required'
  if (input.type === 'expense' && !(EXPENSE_CATEGORIES as readonly string[]).includes(input.category)) {
    return 'purchase.validation.required'
  }
  if (input.date !== undefined && input.date !== '' && !isIsoDay(input.date)) return 'transaction.dateInvalid'
  return null
}

function isIsoDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

