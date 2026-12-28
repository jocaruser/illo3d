// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { authenticateServiceAccount } from '@/Cli/authenticateServiceAccount'

describe('service-account authentication', () => {
  it('uses the account email as the audit actor and obtains an access token', async () => {
    const result = await authenticateServiceAccount({
      getCredentials: async () => ({ client_email: 'coco@example.test' }),
      getAccessToken: async () => 'test-token',
    })
    expect(result).toEqual({ actor: 'coco@example.test', accessToken: 'test-token' })
  })

  it('rejects credentials without a service-account email', async () => {
    await expect(authenticateServiceAccount({
      getCredentials: async () => ({}),
      getAccessToken: async () => 'test-token',
    })).rejects.toThrow('Service-account email is unavailable')
  })

  it('rejects a missing access token without reporting a successful login', async () => {
    await expect(authenticateServiceAccount({
      getCredentials: async () => ({ client_email: 'coco@example.test' }),
      getAccessToken: async () => null,
    })).rejects.toThrow('Unable to obtain a Google access token')
  })
})
