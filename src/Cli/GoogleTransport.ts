export interface AccessTokenProvider {
  getAccessToken(): Promise<string | null>
}

type FetchRequest = (url: string, init?: RequestInit) => Promise<Response>

/** Google requests obtain a token at request time so long-running sessions can renew it. */
export class GoogleTransport {
  constructor(
    private readonly credentials: AccessTokenProvider,
    private readonly fetcher: FetchRequest = fetch,
  ) {}

  async request(url: string, init?: RequestInit): Promise<Response> {
    const token = await this.credentials.getAccessToken()
    if (!token) throw new Error('Unable to obtain a Google access token')
    const headers = new Headers(init?.headers)
    headers.set('Authorization', `Bearer ${token}`)
    return this.fetcher(url, { ...init, headers })
  }
}
