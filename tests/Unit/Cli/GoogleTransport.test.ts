// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { GoogleTransport } from '@/Cli/GoogleTransport'

describe('Google transport', () => {
  it('gets a fresh credential for each request and sends it as a bearer token', async () => {
    const getAccessToken = vi.fn()
      .mockResolvedValueOnce('first-token')
      .mockResolvedValueOnce('second-token')
    const fetcher = vi.fn(async (_url: string, _init?: RequestInit) => new Response(null, { status: 204 }))
    const transport = new GoogleTransport({ getAccessToken }, fetcher)

    await transport.request('https://example.test/one')
    await transport.request('https://example.test/two')

    expect(getAccessToken).toHaveBeenCalledTimes(2)
    expect(new Headers(fetcher.mock.calls[0][1]?.headers).get('Authorization')).toBe('Bearer first-token')
    expect(new Headers(fetcher.mock.calls[1][1]?.headers).get('Authorization')).toBe('Bearer second-token')
  })

  it('does not send a request if an access token is unavailable', async () => {
    const fetcher = vi.fn(async () => new Response())
    const transport = new GoogleTransport({ getAccessToken: async () => null }, fetcher)

    await expect(transport.request('https://example.test')).rejects.toThrow('Unable to obtain a Google access token')
    expect(fetcher).not.toHaveBeenCalled()
  })
})
