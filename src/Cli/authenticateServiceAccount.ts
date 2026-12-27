/** Minimal credential surface supplied by Google's authentication library. */
export interface ServiceAccountCredentials {
  getCredentials(): Promise<{ client_email?: string | null }>
  getAccessToken(): Promise<string | null>
}

export interface AuthenticatedServiceAccount {
  actor: string
  accessToken: string
}

/** Resolve an audit actor and token without exposing either in error messages. */
export async function authenticateServiceAccount(
  credentials: ServiceAccountCredentials,
): Promise<AuthenticatedServiceAccount> {
  const { client_email: actor } = await credentials.getCredentials()
  if (!actor) throw new Error('Service-account email is unavailable')
  const accessToken = await credentials.getAccessToken()
  if (!accessToken) throw new Error('Unable to obtain a Google access token')
  return { actor, accessToken }
}
