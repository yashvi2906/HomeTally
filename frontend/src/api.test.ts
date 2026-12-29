import { afterEach, expect, test, vi } from 'vitest'
import { api, NO_REPLY } from './api'

afterEach(() => vi.unstubAllGlobals())
const answer = (status: number, body: string) => vi.stubGlobal('fetch', async () => new Response(body, { status }))

test('an empty 502, as from a server that is off, says there was no reply', async () => {
  answer(502, '')
  await expect(api('/groups')).rejects.toMatchObject({ message: NO_REPLY, status: 502 })
})
test('a request that never arrives says the same', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
  await expect(api('/groups')).rejects.toMatchObject({ message: NO_REPLY })
})
test('the server’s own words are kept', async () => {
  answer(400, '{"detail":"The date is in the future. Check the day and year."}')
  await expect(api('/groups')).rejects.toMatchObject({ message: 'The date is in the future. Check the day and year.' })
  answer(422, '{"detail":[]}')
  await expect(api('/groups')).rejects.toMatchObject({ message: 'Request failed. Check the entered values.' })
})
