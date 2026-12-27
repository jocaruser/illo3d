import type { JobStatus } from '@/Entity/Job'
import type { PieceStatus } from '@/Entity/Piece'
import type { EntityManager } from '@/Repository/EntityManager'
import { ClientService, type ClientInput, type ClientResult } from '@/Service/ClientService'
import { JobService, type JobResult } from '@/Service/JobService'
import { PieceService, type PieceStatusResult } from '@/Service/PieceService'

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

/** Execute domain commands through the same services used by the app. */
export function executeCommand(
  em: EntityManager,
  command: JobStatusCommand | CreateClientCommand | PieceStatusCommand,
): JobResult | ClientResult | PieceStatusResult {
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
