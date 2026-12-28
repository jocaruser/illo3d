import type { JobStatus } from '@/Entity/Job'
import type { PieceStatus } from '@/Entity/Piece'
import type { EntityManager } from '@/Repository/EntityManager'
import { ClientService, type ClientInput } from '@/Service/ClientService'
import { JobService } from '@/Service/JobService'
import { PieceService } from '@/Service/PieceService'
import { LifecycleService } from '@/Service/LifecycleService'
import { InventoryService } from '@/Service/InventoryService'
import { NoteService } from '@/Service/NoteService'
import { TagService } from '@/Service/TagService'
import { PurchaseService } from '@/Service/PurchaseService'
import { TransactionService } from '@/Service/TransactionService'

export interface CrudCommand {
  resource: 'clients' | 'jobs' | 'pieces' | 'piece-items' | 'inventory' | 'lots' | 'transactions' | 'purchases' | 'notes' | 'tags' | 'tag-links' | 'audit'
  action: 'list' | 'get' | 'create' | 'update' | 'archive' | 'delete' | 'restore' | 'add' | 'remove'
  id?: string
  input?: Record<string, unknown>
  includeInactive?: boolean
}

export interface JobStatusCommand {
  resource: 'jobs'
  action: 'status'
  id: string
  status: JobStatus
  createIncomeTransaction: boolean
}

export interface CreateClientCommand {
  resource: 'clients'
  action: 'create'
  input: ClientInput
}

export interface PieceStatusCommand {
  resource: 'pieces'
  action: 'status'
  id: string
  status: PieceStatus
  decrementInventory?: boolean
  restoreInventory?: boolean
}

export type CliResult =
  | { ok: true; data?: unknown; client?: unknown; job?: unknown; piece?: unknown; item?: unknown; lot?: unknown; transaction?: unknown; note?: unknown; tag?: unknown }
  | { ok: false; error: string; insufficient?: unknown }

/** Execute domain commands through the same services used by the app. */
export function executeCommand(
  em: EntityManager,
  command: JobStatusCommand | CreateClientCommand | PieceStatusCommand | CrudCommand,
): CliResult {
  if (isCrudCommand(command)) return executeCrudCommand(em, command)
  if (command.resource === 'clients') {
    return new ClientService(em).createClient(command.input)
  }
  if (command.resource === 'pieces') {
    const piece = em.pieces.find(command.id)
    if (piece === null) return { ok: false, error: 'errors.actionFailed' }
    return new PieceService(em).updatePieceStatus(piece, command.status, {
      decrementInventory: command.decrementInventory,
      restoreInventory: command.restoreInventory,
    })
  }
  const job = em.jobs.find(command.id)
  if (job === null) return { ok: false, error: 'jobs.jobNotFound' }
  return new JobService(em).updateJobStatus(job, command.status, {
    createIncomeTransaction: command.createIncomeTransaction,
  })
}

function isCrudCommand(
  command: JobStatusCommand | CreateClientCommand | PieceStatusCommand | CrudCommand,
): command is CrudCommand {
  return ['list', 'get', 'create', 'update', 'archive', 'delete', 'restore', 'add', 'remove']
    .includes(command.action)
}

function executeCrudCommand(em: EntityManager, command: CrudCommand): CliResult {
  const service = new ClientService(em)
  const lifecycle = new LifecycleService(em)
  const input = command.input ?? {}
  const id = command.id ?? ''
  const includeInactive = command.includeInactive === true
  const rows = <T extends { id: string; isActive(): boolean }>(values: T[]) =>
    includeInactive ? values : values.filter((value) => value.isActive())
  const read = <T extends { id: string; isActive(): boolean }>(values: T[]) => {
    if (command.action === 'list') return { ok: true as const, data: rows(values) }
    const value = values.find((row) => row.id === id)
    return value === undefined
      ? { ok: false as const, error: 'errors.actionFailed' }
      : { ok: true as const, data: value }
  }
  const requiredId = (): string => {
    if (!id) throw new Error(`${command.resource} ${command.action} requires an ID`)
    return id
  }
  if ((command.resource === 'jobs' && ['create', 'update'].includes(command.action)) ||
      (command.resource === 'pieces' && ['create', 'update'].includes(command.action))) {
    const referenceKey = command.resource === 'jobs' ? 'clientId' : 'jobId'
    const referenceId = optionalString(input, referenceKey)
    if (referenceId !== undefined && !isActiveEntity(
      command.resource === 'jobs' ? em.clients.find(referenceId) : em.jobs.find(referenceId),
    )) return { ok: false, error: command.resource === 'jobs' ? 'jobs.validation.clientRequired' : 'pieces.validation.jobRequired' }
  }
  if (command.resource === 'piece-items' && ['create', 'update'].includes(command.action)) {
    const current = command.action === 'update' ? em.pieceItems.find(id) : null
    const pieceId = optionalString(input, 'pieceId') ?? current?.pieceId
    const inventoryId = optionalString(input, 'inventoryId') ?? current?.inventoryId
    if (!isActiveEntity(pieceId ? em.pieces.find(pieceId) : null)) return { ok: false, error: 'pieces.validation.jobRequired' }
    if (!isActiveEntity(inventoryId ? em.inventory.find(inventoryId) : null)) return { ok: false, error: 'inventoryDetail.notFound' }
  }
  if (command.resource === 'notes' && command.action === 'create') {
    const entityType = stringValue(input, 'entityType')
    const entityId = stringValue(input, 'entityId')
    const entity = entityType === 'client' ? em.clients.find(entityId) : entityType === 'job' ? em.jobs.find(entityId) : null
    if (!isActiveEntity(entity)) return { ok: false, error: 'errors.actionFailed' }
  }
  if (command.resource === 'transactions' && ['create', 'update'].includes(command.action)) {
    const clientId = optionalString(input, 'clientId')
    if (clientId !== undefined && clientId !== '' && !isActiveEntity(em.clients.find(clientId))) {
      return { ok: false, error: 'errors.actionFailed' }
    }
  }
  if (command.resource === 'tags' && ['add', 'remove'].includes(command.action)) {
    const entityType = stringValue(input, 'entityType')
    const entityId = stringValue(input, 'entityId')
    const entity = entityType === 'client' ? em.clients.find(entityId) : entityType === 'job' ? em.jobs.find(entityId) : null
    if (!isActiveEntity(entity)) return { ok: false, error: 'errors.actionFailed' }
  }
  if (command.resource === 'tag-links' && command.action === 'create') {
    const entityType = stringValue(input, 'entityType')
    const entityId = stringValue(input, 'entityId')
    const entity = entityType === 'client' ? em.clients.find(entityId) : entityType === 'job' ? em.jobs.find(entityId) : null
    if (!isActiveEntity(entity) || !isActiveEntity(em.tags.find(stringValue(input, 'tagId')))) {
      return { ok: false, error: 'errors.actionFailed' }
    }
  }
  switch (command.resource) {
    case 'clients': {
      if (command.action === 'list') return read(em.clients.findAll())
      if (command.action === 'get') return read(em.clients.findAll())
      if (command.action === 'create') return service.createClient(input as unknown as ClientInput)
      if (command.action === 'update') return service.updateClient(requiredId(), input as Partial<ClientInput>)
      if (command.action === 'archive') lifecycle.archiveClient(requiredId())
      else if (command.action === 'delete') lifecycle.softDeleteClient(requiredId())
      else if (command.action === 'restore') lifecycle.restoreClient(requiredId())
      else return { ok: false, error: 'errors.actionFailed' }
      return { ok: true, data: em.clients.find(id) }
    }
    case 'jobs': {
      const jobs = em.jobs.findAll()
      if (command.action === 'list' || command.action === 'get') return read(jobs)
      if (command.action === 'create') return new JobService(em).createJob(input as never)
      if (command.action === 'update') return new JobService(em).updateJobFields(requiredId(), input as never)
      if (command.action === 'archive') lifecycle.archiveJob(requiredId())
      else if (command.action === 'delete') lifecycle.softDeleteJob(requiredId())
      else if (command.action === 'restore') lifecycle.restoreJob(requiredId())
      else return { ok: false, error: 'errors.actionFailed' }
      return { ok: true, data: em.jobs.find(id) }
    }
    case 'pieces': {
      const pieces = em.pieces.findAll()
      if (command.action === 'list' || command.action === 'get') return read(pieces)
      if (command.action === 'create') return new PieceService(em).createPiece(input as never)
      if (command.action === 'update') return new PieceService(em).updatePieceFields(requiredId(), {
        jobId: optionalString(input, 'jobId'),
        name: optionalString(input, 'name'),
        price: nullableNumber(input, 'price'),
        units: nullableNumber(input, 'units'),
      })
      if (command.action === 'archive') lifecycle.archivePiece(requiredId())
      else if (command.action === 'delete') lifecycle.softDeletePiece(requiredId())
      else if (command.action === 'restore') lifecycle.restorePiece(requiredId())
      else return { ok: false, error: 'errors.actionFailed' }
      return { ok: true, data: em.pieces.find(id) }
    }
    case 'piece-items': {
      const items = em.pieceItems.findAll()
      if (command.action === 'list' || command.action === 'get') return read(items)
      const pieces = new PieceService(em)
      if (command.action === 'create') return pieces.createPieceItem(input as never)
      if (command.action === 'update') return pieces.updatePieceItem(requiredId(), input as never)
      if (command.action === 'archive') return pieces.archivePieceItem(requiredId())
      if (command.action === 'delete') return pieces.deletePieceItem(requiredId())
      if (command.action === 'restore') return pieces.restorePieceItem(requiredId())
      return { ok: false, error: 'errors.actionFailed' }
    }
    case 'inventory': {
      const items = em.inventory.findAll()
      if (command.action === 'list' || command.action === 'get') return read(items)
      const inventory = new InventoryService(em)
      if (command.action === 'create') return inventory.createInventoryItem(input as never)
      if (command.action === 'update') return inventory.updateInventoryItem(requiredId(), input as never)
      if (command.action === 'archive') lifecycle.archiveInventory(requiredId())
      else if (command.action === 'delete') lifecycle.softDeleteInventory(requiredId())
      else if (command.action === 'restore') lifecycle.restoreInventory(requiredId())
      else return { ok: false, error: 'errors.actionFailed' }
      return { ok: true, data: em.inventory.find(id) }
    }
    case 'lots': {
      const lots = em.lots.findAll()
      if (command.action === 'list' || command.action === 'get') return read(lots)
      if (command.action === 'update') return new InventoryService(em).updateLotFields(requiredId(), input as never)
      if (command.action === 'archive') lifecycle.archiveLot(requiredId())
      else if (command.action === 'delete') lifecycle.softDeleteLot(requiredId())
      else if (command.action === 'restore') lifecycle.restoreLot(requiredId())
      else return { ok: false, error: 'errors.actionFailed' }
      return { ok: true, data: em.lots.find(id) }
    }
    case 'transactions': {
      const transactions = em.transactions.findAll()
      if (command.action === 'list' || command.action === 'get') return read(transactions)
      const service = new TransactionService(em)
      if (command.action === 'create') return service.create(input as never)
      if (command.action === 'update') return service.update(requiredId(), input as never)
      if (command.action === 'archive') return service.archive(requiredId())
      if (command.action === 'delete') return service.delete(requiredId())
      if (command.action === 'restore') return service.restore(requiredId())
      return { ok: false, error: 'errors.actionFailed' }
    }
    case 'purchases':
      if (command.action === 'create') return new PurchaseService(em).recordPurchase(input as never)
      return { ok: false, error: 'errors.actionFailed' }
    case 'notes': {
      const notes = em.crmNotes.findAll()
      if (command.action === 'list' || command.action === 'get') return read(notes)
      const service = new NoteService(em)
      if (command.action === 'create') return service.createNote(input.entityType as never, stringValue(input, 'entityId'), stringValue(input, 'body'), stringValue(input, 'severity'))
      if (command.action === 'update') return service.updateNoteFields(requiredId(), {
        body: optionalString(input, 'body'), severity: optionalString(input, 'severity'),
      })
      if (command.action === 'archive') return service.archiveNote(requiredId())
      if (command.action === 'delete') return service.deleteNote(requiredId())
      if (command.action === 'restore') return service.restoreNote(requiredId())
      return { ok: false, error: 'errors.actionFailed' }
    }
    case 'tags': {
      const tags = em.tags.findAll()
      if (command.action === 'list' || command.action === 'get') return read(tags)
      const service = new TagService(em)
      if (command.action === 'create') return service.createTag(stringValue(input, 'name'))
      if (command.action === 'update') return service.updateTag(requiredId(), stringValue(input, 'name'))
      if (command.action === 'archive') return service.archiveTag(requiredId())
      if (command.action === 'delete') return service.deleteTag(requiredId())
      if (command.action === 'restore') return service.restoreTag(requiredId())
      if (command.action === 'add') return service.addTagToEntity(input.entityType as never, stringValue(input, 'entityId'), stringValue(input, 'name'))
      if (command.action === 'remove') {
        service.removeTagFromEntity(input.entityType as never, stringValue(input, 'entityId'), stringValue(input, 'tagId'))
        return { ok: true, data: null }
      }
      return { ok: false, error: 'errors.actionFailed' }
    }
    case 'tag-links': {
      const links = em.tagLinks.findAll()
      if (command.action === 'list' || command.action === 'get') return read(links)
      const service = new TagService(em)
      if (command.action === 'create') return service.linkExistingTag(
        input.entityType as never, stringValue(input, 'entityId'), stringValue(input, 'tagId'),
      )
      if (command.action === 'delete') return service.removeTagLink(requiredId())
      return { ok: false, error: 'errors.actionFailed' }
    }
    case 'audit':
      if (command.action === 'list') return { ok: true, data: em.auditLog.findAll() }
      if (command.action === 'get') {
        const entry = em.auditLog.findAll().find((row) => row.id === id)
        return entry ? { ok: true, data: entry } : { ok: false, error: 'errors.actionFailed' }
      }
      return { ok: false, error: 'errors.actionFailed' }
  }
}

function stringValue(input: Record<string, unknown>, key: string): string {
  const value = input[key]
  return typeof value === 'string' ? value : ''
}

function optionalString(input: Record<string, unknown>, key: string): string | undefined {
  return typeof input[key] === 'string' ? input[key] as string : undefined
}

function isActiveEntity(entity: { isActive(): boolean } | null): boolean {
  return entity !== null && entity.isActive()
}

function nullableNumber(input: Record<string, unknown>, key: string): number | null | undefined {
  if (!(key in input)) return undefined
  if (input[key] === '') return null
  return typeof input[key] === 'number' ? input[key] : undefined
}
