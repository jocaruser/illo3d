import { METADATA_FILE_NAME } from '@/Config/schema'
import { isShopMetadata } from '@/Entity/ShopMetadata'
import {
  INVALID_JSON_METADATA_DETAIL,
  INVALID_SHOP_METADATA_DETAIL,
  type MetadataReadOutcome,
} from '@/Repository/MetadataReadOutcome'

interface GoogleRequest {
  request(url: string, init?: RequestInit): Promise<Response>
}

const DRIVE_BASE = 'https://www.googleapis.com/drive/v3'

function validateFolderId(folderId: string): void {
  if (!/^[A-Za-z0-9_-]+$/.test(folderId)) throw new Error('Invalid folder ID')
}

/** Read the selected shop's metadata without browser-specific authentication. */
export class GoogleDriveGateway {
  constructor(private readonly transport: GoogleRequest) {}

  async getFolderName(folderId: string): Promise<string> {
    validateFolderId(folderId)
    const response = await this.transport.request(`${DRIVE_BASE}/files/${encodeURIComponent(folderId)}?fields=name`)
    if (!response.ok) throw new Error(`Google Drive read failed (${response.status})`)
    const payload = await response.json() as { name?: string }
    return payload.name ?? ''
  }

  async readMetadata(folderId: string): Promise<MetadataReadOutcome> {
    validateFolderId(folderId)
    const query = `name='${METADATA_FILE_NAME}' and '${folderId}' in parents and trashed=false`
    const response = await this.transport.request(
      `${DRIVE_BASE}/files?q=${encodeURIComponent(query)}&fields=files(id)&pageSize=2`,
    )
    if (!response.ok) throw new Error(`Google Drive read failed (${response.status})`)
    const list = await response.json() as { files?: { id?: string }[] }
    const files = list.files ?? []
    if (files.length === 0) return { kind: 'absent' }
    if (files.length !== 1 || !files[0].id) {
      return { kind: 'damaged', detail: 'metadata file is not uniquely identifiable' }
    }
    const file = await this.transport.request(`${DRIVE_BASE}/files/${encodeURIComponent(files[0].id)}?alt=media`)
    if (!file.ok) throw new Error(`Google Drive read failed (${file.status})`)
    const text = await file.text()
    let value: unknown
    try {
      value = JSON.parse(text)
    } catch {
      return { kind: 'damaged', detail: INVALID_JSON_METADATA_DETAIL }
    }
    return isShopMetadata(value)
      ? { kind: 'present', metadata: value }
      : { kind: 'damaged', detail: INVALID_SHOP_METADATA_DETAIL }
  }
}
