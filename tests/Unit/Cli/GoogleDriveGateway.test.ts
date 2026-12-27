// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { GoogleDriveGateway } from '@/Cli/GoogleDriveGateway'

const metadata = {
  app: 'illo3d', version: '3.2.3', spreadsheetId: 'book',
  createdAt: '2026-01-01', createdBy: 'owner@example.test',
}

describe('Google Drive gateway', () => {
  it('reads the selected folder name', async () => {
    const request = vi.fn(async () => new Response(JSON.stringify({ name: 'Test shop' })))
    const gateway = new GoogleDriveGateway({ request })

    expect(await gateway.getFolderName('folder-id')).toBe('Test shop')
  })

  it('finds and reads the metadata in the selected folder', async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ files: [{ id: 'metadata-id' }] })))
      .mockResolvedValueOnce(new Response(JSON.stringify(metadata)))
    const gateway = new GoogleDriveGateway({ request })

    expect(await gateway.readMetadata('folder-id')).toEqual({ kind: 'present', metadata })
    expect(request).toHaveBeenCalledTimes(2)
    expect(decodeURIComponent(request.mock.calls[0][0])).toContain("'folder-id' in parents")
  })

  it('rejects a folder ID that could alter the Drive search query', async () => {
    const request = vi.fn()
    const gateway = new GoogleDriveGateway({ request })

    await expect(gateway.readMetadata("x' or trashed=false")).rejects.toThrow('Invalid folder ID')
    expect(request).not.toHaveBeenCalled()
  })

  it('reports absent and damaged metadata distinctly', async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ files: [] })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ files: [{ id: 'm' }] })))
      .mockResolvedValueOnce(new Response('{bad json'))
    const gateway = new GoogleDriveGateway({ request })

    expect(await gateway.readMetadata('folder')).toEqual({ kind: 'absent' })
    expect(await gateway.readMetadata('folder')).toMatchObject({ kind: 'damaged' })
  })
})
