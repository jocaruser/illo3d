#!/usr/bin/env node
import { GoogleAuth } from 'google-auth-library'
import { SystemClock } from '@/Service/Clock'
import { EntityManager } from '@/Repository/EntityManager'
import { authenticateServiceAccount } from './authenticateServiceAccount'
import { executeCommand } from './executeCommand'
import { GoogleDriveGateway } from './GoogleDriveGateway'
import { GoogleSheetsGateway } from './GoogleSheetsGateway'
import { GoogleTransport } from './GoogleTransport'
import { openShop } from './openShop'
import { saveShop } from './saveShop'
import type { CrudCommand } from './executeCommand'
import { APP_VERSION } from '@/Config/version'

interface CliAuth {
  getCredentials(): Promise<{ client_email?: string | null }>
  getClient(): Promise<{ getAccessToken(): Promise<{ token?: string | null }> }>
}

export interface CliDependencies {
  createAuth?: (keyFile: string, scopes: string[]) => CliAuth
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>
}

/** CLI process boundary: credentials and shop data stay out of error output. */
export async function run(
  argv: string[],
  env: Record<string, string | undefined> = process.env,
  dependencies: CliDependencies = {},
): Promise<number> {
  try {
    if (argv[0] === '--help' || argv[0] === '-h') {
      process.stdout.write(`${HELP}\n`)
      return 0
    }
    if (argv[0] === '--version' || argv[0] === '-v') {
      process.stdout.write(`${APP_VERSION}\n`)
      return 0
    }
    const command = parseCommand(argv)
    const folderId = env.ILLO3D_SHOP_FOLDER_ID
    const keyFile = env.GOOGLE_APPLICATION_CREDENTIALS
    if (!keyFile) throw new Error('Set GOOGLE_APPLICATION_CREDENTIALS')
    const scopes = [
      'https://www.googleapis.com/auth/drive.readonly',
      'https://www.googleapis.com/auth/spreadsheets',
    ]
    const auth = dependencies.createAuth?.(keyFile, scopes) ?? new GoogleAuth({ keyFile, scopes })
    const client = await auth.getClient()
    const credentials = {
      getCredentials: () => auth.getCredentials(),
      getAccessToken: async () => (await client.getAccessToken()).token ?? null,
    }
    const identity = await authenticateServiceAccount(credentials)
    if ('resource' in command && command.resource === 'auth') {
      process.stdout.write(`${JSON.stringify({ ok: true, actor: identity.actor })}\n`)
      return 0
    }
    if (!folderId) throw new Error('Set ILLO3D_SHOP_FOLDER_ID')
    const transport = new GoogleTransport(credentials, dependencies.fetcher)
    const drive = new GoogleDriveGateway(transport)
    const sheets = new GoogleSheetsGateway(transport)
    const shop = await openShop(folderId, drive, sheets)
    if ('resource' in command && command.resource === 'shop') {
      process.stdout.write(`${JSON.stringify({
        ok: true,
        shop: { folderId, workbookId: shop.workbookId, sheets: shop.sheetInfo.map(({ name, sheetId }) => ({ name, sheetId })) },
      })}\n`)
      return 0
    }
    const em = new EntityManager(shop.tabs, new SystemClock(), () => identity.actor)
    const result = executeCommand(em, command)
    if ('ok' in result && !result.ok) {
      process.stderr.write(`${JSON.stringify(result)}\n`)
      return 2
    }
    const saved = await saveShop(shop, sheets)
    if (!saved.ok) {
      process.stderr.write(`${JSON.stringify({ error: saved.outcome })}\n`)
      return saved.outcome === 'outcome_unknown' ? 3 : 2
    }
    process.stdout.write(`${JSON.stringify({ result, save: saved.outcome })}\n`)
    return 0
  } catch (error) {
    process.stderr.write(`${JSON.stringify({ error: error instanceof Error ? error.message : 'Unexpected CLI failure' })}\n`)
    return 2
  }
}

export function parseCommand(args: string[]) {
  const [resource, action, ...rest] = args
  if (resource === 'auth' && action === 'status' && rest.length === 0) return { resource, action } as const
  if (resource === 'shop' && action === 'inspect' && rest.length === 0) return { resource, action } as const
  const [id, value, ...options] = rest
  if (resource === 'jobs' && action === 'status' && id && value &&
      ['draft', 'in_progress', 'delivered', 'paid', 'cancelled'].includes(value)) {
    if (options.some((option) => option !== '--create-income') ||
        (options.includes('--create-income') && value !== 'paid')) throw new Error('jobs status accepts --create-income only when status is paid')
    return { resource, action, id, status: value as 'draft' | 'in_progress' | 'delivered' | 'paid' | 'cancelled',
      createIncomeTransaction: options.includes('--create-income') } as const
  }
  if (resource === 'pieces' && action === 'status' && id && value &&
      ['pending', 'done', 'failed'].includes(value)) {
    if (options.some((option) => option !== '--decrement-inventory' && option !== '--restore-inventory') ||
        (options.includes('--decrement-inventory') && options.includes('--restore-inventory')) ||
        (options.includes('--decrement-inventory') && value === 'pending') ||
        (options.includes('--restore-inventory') && value !== 'pending')) {
      throw new Error('piece status has incompatible inventory options')
    }
    return { resource, action, id, status: value as 'pending' | 'done' | 'failed',
      decrementInventory: options.includes('--decrement-inventory'),
      restoreInventory: options.includes('--restore-inventory') } as const
  }
  if (!isCrudResource(resource) || !isCrudAction(action)) throw new Error(HELP)
  validateAction(resource, action)
  if (action === 'list') {
    const parsed = parseOptions(rest)
    if (Object.keys(parsed).some((key) => key !== 'all')) throw new Error('list accepts only --all')
    return { resource, action, includeInactive: parsed.all === true } satisfies CrudCommand
  }
  if (action === 'get') {
    if (rest.length !== 1 || !rest[0] || rest[0].startsWith('--')) throw new Error(`${resource} get requires one ID`)
    return { resource, action, id: rest[0] } satisfies CrudCommand
  }
  if (resource === 'tags' && (action === 'add' || action === 'remove')) {
    const input = parseOptions(rest)
    const required = action === 'add' ? ['entityType', 'entityId', 'name'] : ['entityType', 'entityId', 'tagId']
    for (const field of required) if (input[field] === undefined) throw new Error(`tags ${action} requires --${field}`)
    validateCommandFields(resource, action, input)
    return { resource, action, input } satisfies CrudCommand
  }
  if (action === 'archive' || action === 'delete' || action === 'restore') {
    if (rest.length !== 1 || !rest[0] || rest[0].startsWith('--')) throw new Error(`${resource} ${action} requires one ID`)
    return { resource, action, id: rest[0] } satisfies CrudCommand
  }
  const commandId = action === 'update' ? rest[0] : undefined
  const optionArgs = action === 'update' ? rest.slice(1) : rest
  if (action === 'update' && (!commandId || commandId.startsWith('--'))) {
    throw new Error(`${resource} update requires an ID`)
  }
  const input = parseOptions(optionArgs)
  if (Object.keys(input).length === 0) throw new Error(`${resource} ${action} requires at least one field`)
  validateRequiredFields(resource, action, input)
  if (resource === 'purchases' && action === 'create') input.lines = parsePurchaseLines(input)
  validateCommandFields(resource, action, input)
  return { resource, action, ...(commandId === undefined ? {} : { id: commandId }), input } satisfies CrudCommand
}

const CRUD_RESOURCES = ['clients', 'jobs', 'pieces', 'piece-items', 'inventory', 'lots', 'transactions', 'purchases', 'notes', 'tags', 'tag-links', 'audit'] as const
const CRUD_ACTIONS = ['list', 'get', 'create', 'update', 'archive', 'delete', 'restore', 'add', 'remove'] as const
const BOOLEAN_OPTIONS = ['add-to-inventory', 'create-income', 'decrement-inventory', 'restore-inventory', 'all']
const NUMERIC_OPTIONS = ['price', 'units', 'quantity', 'amount', 'qty-current', 'warn-yellow', 'warn-orange', 'warn-red']

const HELP = `Supported commands: illo3d <resource> <action> [ID] [--field VALUE]
Resources: clients, jobs, pieces, piece-items, inventory, lots, transactions, purchases, notes, tags, tag-links, audit
Actions: list [--all], get ID, create, update ID, archive ID, delete ID, restore ID, status ID VALUE
Options use --kebab-case; numeric values are validated and zero is preserved. Use --clear-field to clear a string field.`

function isCrudResource(value: string | undefined): value is CrudCommand['resource'] {
  return (CRUD_RESOURCES as readonly string[]).includes(value ?? '')
}

function isCrudAction(value: string | undefined): value is CrudCommand['action'] {
  return (CRUD_ACTIONS as readonly string[]).includes(value ?? '')
}

function parseOptions(args: string[]): Record<string, unknown> {
  const input: Record<string, unknown> = {}
  for (let index = 0; index < args.length; index += 1) {
    const raw = args[index]
    if (!raw?.startsWith('--')) throw new Error(`Unexpected argument: ${raw ?? ''}`)
    const key = raw.slice(2)
    if (key.startsWith('clear-')) {
      const field = toCamel(key.slice(6))
      if (Object.prototype.hasOwnProperty.call(input, field)) throw new Error(`${raw} conflicts with another option`)
      input[field] = ''
      continue
    }
    if (BOOLEAN_OPTIONS.includes(key)) {
      input[toCamel(key)] = true
      continue
    }
    const value = args[index + 1]
    if (value === undefined || value.startsWith('--')) throw new Error(`${raw} requires a value`)
    index += 1
    const field = toCamel(key)
    const alreadyProvided = Object.prototype.hasOwnProperty.call(input, field)
    if (alreadyProvided && key !== 'line-existing' && key !== 'line-new') {
      throw new Error(`${raw} was provided more than once`)
    }
    if (NUMERIC_OPTIONS.includes(key)) {
      const number = Number(value)
      if (!Number.isFinite(number)) throw new Error(`${raw} requires a finite number`)
      input[field] = number
    } else if (Object.prototype.hasOwnProperty.call(input, field) && key !== 'line-existing' && key !== 'line-new') {
      throw new Error(`${raw} was provided more than once`)
    } else if (alreadyProvided) {
      const previous = input[field]
      input[field] = Array.isArray(previous) ? [...previous, value] : [previous, value]
    } else {
      input[field] = value
    }
  }
  return input
}

function parsePurchaseLines(input: Record<string, unknown>): Array<Record<string, unknown>> {
  const lines: Array<Record<string, unknown>> = []
  for (const raw of asStringList(input.lineExisting)) {
    const [inventoryId, quantityText, amountText, ...extra] = raw.split(',')
    const quantity = Number(quantityText)
    const amount = Number(amountText)
    if (!inventoryId || extra.length > 0 || !Number.isFinite(quantity) || !Number.isFinite(amount)) {
      throw new Error('--line-existing format is ID,QUANTITY,AMOUNT')
    }
    lines.push({ mode: 'existing', inventoryId, quantity, amount })
  }
  for (const raw of asStringList(input.lineNew)) {
    const [name, type, quantityText, amountText, ...extra] = raw.split(',')
    const quantity = Number(quantityText)
    const amount = Number(amountText)
    if (!name || !type || extra.length > 0 || !Number.isFinite(quantity) || !Number.isFinite(amount)) {
      throw new Error('--line-new format is NAME,TYPE,QUANTITY,AMOUNT')
    }
    lines.push({ mode: 'new', name, type, quantity, amount })
  }
  return lines
}

function asStringList(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function toCamel(value: string): string {
  return value.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())
}

function validateRequiredFields(resource: CrudCommand['resource'], action: CrudCommand['action'], input: Record<string, unknown>): void {
  if (action !== 'create') return
  if (resource === 'lots') throw new Error('lots are created through purchases create')
  const required: Partial<Record<CrudCommand['resource'], string[]>> = {
    clients: ['name'], jobs: ['clientId', 'description'], pieces: ['jobId', 'name'],
    'piece-items': ['pieceId', 'inventoryId', 'quantity'], inventory: ['name', 'type'],
    lots: ['inventoryId', 'transactionId', 'quantity', 'amount'],
    transactions: ['type', 'amount', 'category', 'concept'],
    purchases: ['category'],
    notes: ['entityType', 'entityId', 'body', 'severity'], tags: ['name'],
    'tag-links': ['tagId', 'entityType', 'entityId'],
  }
  for (const field of required[resource] ?? []) {
    if (input[field] === undefined || input[field] === '') throw new Error(`${resource} create requires --${field.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`)
  }
  if (resource === 'audit') throw new Error('audit is read-only')
}

function validateCommandFields(
  resource: CrudCommand['resource'], action: CrudCommand['action'], input: Record<string, unknown>,
): void {
  const fields: Record<CrudCommand['resource'], string[]> = {
    clients: ['name', 'email', 'phone', 'notes', 'preferredContact', 'leadSource', 'address'],
    jobs: ['clientId', 'description', 'dueDate'],
    pieces: ['jobId', 'name', 'price', 'units'],
    'piece-items': ['pieceId', 'inventoryId', 'quantity'],
    inventory: ['name', 'type', 'qtyCurrent', 'warnYellow', 'warnOrange', 'warnRed', 'colour'],
    lots: ['quantity', 'amount'],
    transactions: ['date', 'type', 'amount', 'category', 'concept', 'clientId', 'notes'],
    purchases: ['category', 'date', 'notes', 'addToInventory', 'amount', 'lineExisting', 'lineNew', 'lines'],
    notes: ['entityType', 'entityId', 'body', 'severity'],
    tags: action === 'add' ? ['entityType', 'entityId', 'name'] : action === 'remove' ? ['entityType', 'entityId', 'tagId'] : ['name'],
    'tag-links': ['tagId', 'entityType', 'entityId'],
    audit: [],
  }
  const allowedFields = new Set(fields[resource])
  for (const key of Object.keys(input)) {
    if (!allowedFields.has(key)) throw new Error(`Unsupported field --${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)} for ${resource} ${action}`)
  }
  if (action === 'create' && Object.values(input).some((value) => value === '' && resource !== 'clients')) {
    throw new Error(`${resource} create does not accept clear options`)
  }
}


function validateAction(resource: CrudCommand['resource'], action: CrudCommand['action']): void {
  const allowed: Record<CrudCommand['resource'], readonly CrudCommand['action'][]> = {
    clients: ['list', 'get', 'create', 'update', 'archive', 'delete', 'restore'],
    jobs: ['list', 'get', 'create', 'update', 'archive', 'delete', 'restore'],
    pieces: ['list', 'get', 'create', 'update', 'archive', 'delete', 'restore'],
    'piece-items': ['list', 'get', 'create', 'update', 'archive', 'delete', 'restore'],
    inventory: ['list', 'get', 'create', 'update', 'archive', 'delete', 'restore'],
    lots: ['list', 'get', 'update', 'archive', 'delete', 'restore'],
    transactions: ['list', 'get', 'create', 'update', 'archive', 'delete', 'restore'],
    purchases: ['create'],
    notes: ['list', 'get', 'create', 'update', 'archive', 'delete', 'restore'],
    tags: ['list', 'get', 'create', 'update', 'archive', 'delete', 'restore', 'add', 'remove'],
    'tag-links': ['list', 'get', 'create', 'delete'],
    audit: ['list', 'get'],
  }
  if (!allowed[resource].includes(action)) throw new Error(`${resource} ${action} is not supported`)
}

