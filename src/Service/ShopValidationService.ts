import { SHEET_HEADERS, SHEET_NAMES } from '@/Config/schema'
import { APP_VERSION, parseMajorVersion } from '@/Config/version'
import type { Shop, ShopMetadata } from '@/Entity/ShopMetadata'
import type { FolderRepositoryInterface } from '@/Repository/FolderRepositoryInterface'
import type { WorkbookRepositoryInterface } from '@/Repository/WorkbookRepositoryInterface'

export type ShopValidationResult =
  | { ok: true; shop: Shop; metadata: ShopMetadata }
  | { ok: false; error: 'not_shop' }
  | { ok: false; error: 'version_behind'; shopVersion: string; appVersion: string }
  | { ok: false; error: 'version_ahead'; shopVersion: string; appVersion: string }
  | { ok: false; error: 'version_unreadable'; shopVersion: string; appVersion: string }
  | { ok: false; error: 'structure'; detail: string }

export type StructureValidationResult = { ok: true } | { ok: false; detail: string }

/**
 * Validates that a folder is an openable illo3d shop: metadata present, major
 * version compatible, and the workbook structure matching the canonical schema.
 */
export class ShopValidationService {
  constructor(
    private readonly folderRepo: Pick<FolderRepositoryInterface, 'readMetadata' | 'getFolderName'>,
    private readonly workbookRepo: Pick<WorkbookRepositoryInterface, 'getSheetNames' | 'getHeaderRow'>,
  ) {}

  async validateShopFolder(folderId: string): Promise<ShopValidationResult> {
    const outcome = await this.folderRepo.readMetadata(folderId)
    if (outcome.kind === 'absent') return { ok: false, error: 'not_shop' }
    if (outcome.kind === 'damaged') {
      return { ok: false, error: 'structure', detail: outcome.detail }
    }
    const metadata = outcome.metadata

    const shopMajor = parseMajorVersion(metadata.version)
    const appMajor = parseMajorVersion(APP_VERSION)
    if (shopMajor === null) {
      return {
        ok: false,
        error: 'version_unreadable',
        shopVersion: metadata.version,
        appVersion: APP_VERSION,
      }
    }
    if (appMajor === null || shopMajor < appMajor) {
      return {
        ok: false,
        error: 'version_behind',
        shopVersion: metadata.version,
        appVersion: APP_VERSION,
      }
    }
    if (shopMajor > appMajor) {
      return {
        ok: false,
        error: 'version_ahead',
        shopVersion: metadata.version,
        appVersion: APP_VERSION,
      }
    }

    const structure = await this.validateStructure(metadata.spreadsheetId)
    if (!structure.ok) return { ok: false, error: 'structure', detail: structure.detail }

    const folderName = await this.folderRepo.getFolderName(folderId)
    return {
      ok: true,
      shop: {
        folderId,
        folderName,
        spreadsheetId: metadata.spreadsheetId,
        metadataVersion: metadata.version,
      },
      metadata,
    }
  }

  /** Every canonical sheet must exist with a header row equal to the canonical header. */
  async validateStructure(workbookId: string): Promise<StructureValidationResult> {
    const present = await this.workbookRepo.getSheetNames(workbookId)
    for (const sheet of SHEET_NAMES) {
      if (!present.includes(sheet)) {
        return { ok: false, detail: `missing sheet '${sheet}'` }
      }
      const header = await this.workbookRepo.getHeaderRow(workbookId, sheet)
      const canonical = SHEET_HEADERS[sheet]
      const width = Math.max(header.length, canonical.length)
      for (let index = 0; index < width; index += 1) {
        if ((header[index] ?? '') !== (canonical[index] ?? '')) {
          return {
            ok: false,
            detail: `sheet '${sheet}' column ${index + 1}: expected '${canonical[index] ?? ''}', found '${header[index] ?? ''}'`,
          }
        }
      }
    }
    return { ok: true }
  }
}
