import { expect, test } from 'vitest'
import { readAppearance } from './appearance'

const holding = (saved: Record<string, string>) => ({ getItem: (key: string) => saved[key] ?? null })
const blocked = { getItem: (): string => { throw new Error('SecurityError') } }

test('with nothing saved the mode follows the device and the colour is black and white', () => {
  expect(readAppearance(holding({}), true)).toEqual({ theme: 'dark', colour: 'mono' })
  expect(readAppearance(holding({}), false)).toEqual({ theme: 'light', colour: 'mono' })
})

test('saved values win over the device', () => {
  expect(readAppearance(holding({ 'hometally.theme': 'light', 'hometally.colour': 'blue' }), true)).toEqual({ theme: 'light', colour: 'blue' })
  expect(readAppearance(holding({ 'hometally.theme': 'dark', 'hometally.colour': 'orange' }), false)).toEqual({ theme: 'dark', colour: 'orange' })
})

test('one saved value does not fix the other', () => {
  expect(readAppearance(holding({ 'hometally.colour': 'plum' }), true)).toEqual({ theme: 'dark', colour: 'plum' })
})

test('an unknown saved value is ignored', () => {
  expect(readAppearance(holding({ 'hometally.theme': 'sepia', 'hometally.colour': 'gold' }), true)).toEqual({ theme: 'dark', colour: 'mono' })
})

test('a storage that throws gives the device mode', () => {
  expect(readAppearance(blocked, true)).toEqual({ theme: 'dark', colour: 'mono' })
})
