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

/** CLI process boundary: credentials and shop data stay out of error output. */
export async function run(argv: string[], env: Record<string, string | undefined> = process.env): Promise<number> {
  try {
    const folderId = env.ILLO3D_SHOP_FOLDER_ID
    const keyFile = env.GOOGLE_APPLICATION_CREDENTIALS
    if (!folderId || !keyFile) throw new Error('Set ILLO3D_SHOP_FOLDER_ID and GOOGLE_APPLICATION_CREDENTIALS')
    const auth = new GoogleAuth({ keyFile, scopes: [
      'https://www.googleapis.com/auth/drive.readonly',
      'https://www.googleapis.com/auth/spreadsheets',
    ] })
    const client = await auth.getClient()
    const credentials = {
      getCredentials: () => auth.getCredentials(),
      getAccessToken: async () => (await client.getAccessToken()).token ?? null,
    }
    const identity = await authenticateServiceAccount(credentials)
    const transport = new GoogleTransport(credentials)
    const drive = new GoogleDriveGateway(transport)
    const sheets = new GoogleSheetsGateway(transport)
    const shop = await openShop(folderId, drive, sheets)
    const em = new EntityManager(shop.tabs, new SystemClock(), () => identity.actor)
    const command = parseCommand(argv)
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
  if (resource === 'clients' && action === 'create') {
    const name = option(rest, '--name')
    if (!name) throw new Error('clients create requires --name')
    return { resource, action, input: { name, email: option(rest, '--email') ?? '' } } as const
  }
  const [id, value, ...options] = rest
  if (resource === 'jobs' && action === 'status' && id && value &&
      ['draft', 'in_progress', 'delivered', 'paid', 'cancelled'].includes(value)) {
    return { resource, action, id, status: value as 'draft' | 'in_progress' | 'delivered' | 'paid' | 'cancelled',
      createIncomeTransaction: options.includes('--create-income') } as const
  }
  if (resource === 'pieces' && action === 'status' && id && value &&
      ['pending', 'done', 'failed'].includes(value)) {
    return { resource, action, id, status: value as 'pending' | 'done' | 'failed',
      decrementInventory: options.includes('--decrement-inventory'),
      restoreInventory: options.includes('--restore-inventory') } as const
  }
  throw new Error('Supported commands: clients create --name NAME; jobs status ID STATUS; pieces status ID STATUS')
}

function option(args: string[], name: string): string | undefined {
  const index = args.indexOf(name)
  const value = index < 0 ? undefined : args[index + 1]
  if (index >= 0 && (!value || value.startsWith('--'))) throw new Error(`${name} requires a value`)
  return value
}

