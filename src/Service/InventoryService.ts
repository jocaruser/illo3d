import { InventoryItem, INVENTORY_TYPES, type InventoryType } from '@/Entity/InventoryItem'
import type { Lot } from '@/Entity/Lot'
import type { Transaction } from '@/Entity/Transaction'
import type { EntityManager } from '@/Repository/EntityManager'
import { isoInstant } from './Clock'

export interface ThresholdsInput {
  yellow: number
  orange: number
  red: number
}

export interface LotFieldsInput {
  quantity: number
  amount: number
}

export interface InventoryInput {
  name: string
  type: InventoryType
  qtyCurrent?: number
  warnYellow?: number
  warnOrange?: number
  warnRed?: number
  colour?: string
}

export type InventoryResult = { ok: true; item: InventoryItem } | { ok: false; error: string }

export type LotResult = { ok: true; lot: Lot } | { ok: false; error: string }

export type TransactionResult =
  | { ok: true; transaction: Transaction }
  | { ok: false; error: string }

const COLOUR_PATTERN = /^#[0-9a-fA-F]{6}$/

export class InventoryService {
  constructor(private readonly em: EntityManager) {}

  createInventoryItem(input: InventoryInput): InventoryResult {
    const invalid = validateInventoryInput(input)
    if (invalid !== null) return { ok: false, error: invalid }
    const item = new InventoryItem()
    item.id = this.em.inventory.nextId()
    item.name = input.name.trim()
    item.type = input.type
    item.qtyCurrent = input.qtyCurrent ?? 0
    item.warnYellow = input.warnYellow ?? 0
    item.warnOrange = input.warnOrange ?? 0
    item.warnRed = input.warnRed ?? 0
    item.colour = input.colour ?? ''
    item.createdAt = isoInstant(this.em.clock)
    this.em.inventory.save(item)
    return { ok: true, item }
  }

  updateInventoryItem(id: string, input: Partial<InventoryInput>): InventoryResult {
    const item = this.em.inventory.find(id)
    if (item === null) return { ok: false, error: 'inventoryDetail.notFound' }
    const invalid = validateInventoryInput({
      name: input.name ?? item.name,
      type: input.type ?? item.type,
      qtyCurrent: input.qtyCurrent ?? item.qtyCurrent,
      warnYellow: input.warnYellow ?? item.warnYellow,
      warnOrange: input.warnOrange ?? item.warnOrange,
      warnRed: input.warnRed ?? item.warnRed,
      colour: input.colour ?? item.colour,
    })
    if (invalid !== null) return { ok: false, error: invalid }
    if (input.name !== undefined) item.name = input.name.trim()
    if (input.type !== undefined) item.type = input.type
    if (input.qtyCurrent !== undefined) item.qtyCurrent = Math.round(input.qtyCurrent * 100) / 100
    if (input.warnYellow !== undefined) item.warnYellow = input.warnYellow
    if (input.warnOrange !== undefined) item.warnOrange = input.warnOrange
    if (input.warnRed !== undefined) item.warnRed = input.warnRed
    if (input.colour !== undefined) item.colour = input.colour
    this.em.inventory.save(item)
    return { ok: true, item }
  }

  updateQtyCurrent(id: string, value: number): InventoryResult {
    const item = this.em.inventory.find(id)
    if (item === null) return { ok: false, error: 'inventoryDetail.notFound' }
    if (!Number.isFinite(value) || value < 0) {
      return { ok: false, error: 'inventoryDetail.qtyInvalid' }
    }
    item.qtyCurrent = Math.round(value * 100) / 100
    this.em.inventory.save(item)
    return { ok: true, item }
  }

  updateThresholds(id: string, thresholds: ThresholdsInput): InventoryResult {
    const item = this.em.inventory.find(id)
    if (item === null) return { ok: false, error: 'inventoryDetail.notFound' }
    for (const value of [thresholds.yellow, thresholds.orange, thresholds.red]) {
      if (!Number.isInteger(value) || value < 0) {
        return { ok: false, error: 'inventoryDetail.saveError' }
      }
    }
    item.warnYellow = thresholds.yellow
    item.warnOrange = thresholds.orange
    item.warnRed = thresholds.red
    this.em.inventory.save(item)
    return { ok: true, item }
  }

  /** `#RRGGBB`, or '' to clear the swatch. */
  updateColour(id: string, colour: string): InventoryResult {
    const item = this.em.inventory.find(id)
    if (item === null) return { ok: false, error: 'inventoryDetail.notFound' }
    if (colour !== '' && !COLOUR_PATTERN.test(colour)) {
      return { ok: false, error: 'errors.actionFailed' }
    }
    item.colour = colour
    this.em.inventory.save(item)
    return { ok: true, item }
  }

  updateLot(lotId: string, fields: LotFieldsInput): LotResult {
    const lot = this.em.lots.find(lotId)
    if (lot === null) return { ok: false, error: 'errors.actionFailed' }
    if (!Number.isFinite(fields.quantity) || fields.quantity <= 0) {
      return { ok: false, error: 'inventoryDetail.lotQuantityInvalid' }
    }
    if (!Number.isFinite(fields.amount) || fields.amount < 0) {
      return { ok: false, error: 'inventoryDetail.lotAmountInvalid' }
    }
    lot.quantity = fields.quantity
    lot.amount = fields.amount
    this.em.lots.save(lot)
    return { ok: true, lot }
  }

  updateLotFields(lotId: string, fields: Partial<LotFieldsInput>): LotResult {
    const lot = this.em.lots.find(lotId)
    if (lot === null) return { ok: false, error: 'errors.actionFailed' }
    const quantity = fields.quantity ?? lot.quantity
    const amount = fields.amount ?? lot.amount
    if (quantity === undefined || !Number.isFinite(quantity) || quantity <= 0) {
      return { ok: false, error: 'inventoryDetail.lotQuantityInvalid' }
    }
    if (amount === undefined || !Number.isFinite(amount) || amount < 0) {
      return { ok: false, error: 'inventoryDetail.lotAmountInvalid' }
    }
    lot.quantity = quantity
    lot.amount = amount
    this.em.lots.save(lot)
    return { ok: true, lot }
  }

  /** Expense edit from the transaction detail page: amount stays negative. */
  updateTransactionAmount(transactionId: string, amount: number): TransactionResult {
    const transaction = this.em.transactions.find(transactionId)
    if (transaction === null || !transaction.isExpense()) {
      return { ok: false, error: 'expenseTransactionDetail.notFound' }
    }
    if (!Number.isFinite(amount) || amount >= 0) {
      return { ok: false, error: 'expenseTransactionDetail.amountInvalid' }
    }
    transaction.amount = amount
    this.em.transactions.save(transaction)
    return { ok: true, transaction }
  }
}

function validateInventoryInput(input: InventoryInput): string | null {
  if (input.name.trim() === '') return 'inventoryDetail.saveError'
  if (!(INVENTORY_TYPES as readonly string[]).includes(input.type)) return 'inventoryDetail.saveError'
  if (input.qtyCurrent !== undefined && (!Number.isFinite(input.qtyCurrent) || input.qtyCurrent < 0)) {
    return 'inventoryDetail.qtyInvalid'
  }
  for (const threshold of [input.warnYellow, input.warnOrange, input.warnRed]) {
    if (threshold !== undefined && (!Number.isInteger(threshold) || threshold < 0)) return 'inventoryDetail.saveError'
  }
  if (input.colour !== undefined && input.colour !== '' && !COLOUR_PATTERN.test(input.colour)) {
    return 'errors.actionFailed'
  }
  return null
}
