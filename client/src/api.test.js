import { afterEach, describe, expect, it, vi } from 'vitest'
import { dateKey, request } from './api.js'

afterEach(() => vi.unstubAllGlobals())

describe('API helper', () => {
  it('formats dates in the local calendar day', () => {
    const date = new Date(2026, 9, 15, 23, 30)
    expect(dateKey(date)).toBe('2026-10-15')
  })

  it('sends a bearer token and surfaces API validation messages', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: false, status: 400, json: async () => ({ message: 'Date cannot be in the future.' }) })
    vi.stubGlobal('fetch', fetch)
    await expect(request('/readings', { token: 'demo-token', method: 'POST', body: JSON.stringify({ value: 100 }) })).rejects.toThrow('Date cannot be in the future.')
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer demo-token')
  })
})
