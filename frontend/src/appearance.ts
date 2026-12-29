import { useEffect, useLayoutEffect, useState } from 'react'

// The inline script in index.html repeats these keys and values so the page paints in them; change both together.
const THEMES = ['light', 'dark'] as const
export const UI_COLOURS = ['mono', 'green', 'teal', 'blue', 'plum', 'red', 'orange'] as const
const KEYS = { theme: 'hometally.theme', colour: 'hometally.colour' } as const
const DARK_DEVICE = '(prefers-color-scheme: dark)'

export type Theme = typeof THEMES[number]
export type UiColour = typeof UI_COLOURS[number]
export type Appearance = { theme: Theme; colour: UiColour }

/** A saved value, or nothing when it is unknown or the browser blocks storage. */
function saved<T extends string>(storage: Pick<Storage, 'getItem'>, key: string, allowed: readonly T[]): T | undefined {
  try {
    const value = storage.getItem(key)
    return allowed.find(option => option === value)
  } catch {
    return undefined
  }
}

const chosen = (storage: Pick<Storage, 'getItem'>): Partial<Appearance> => ({
  theme: saved(storage, KEYS.theme, THEMES),
  colour: saved(storage, KEYS.colour, UI_COLOURS),
})

const withDefaults = (picked: Partial<Appearance>, prefersDark: boolean): Appearance => ({
  theme: picked.theme ?? (prefersDark ? 'dark' : 'light'),
  colour: picked.colour ?? 'mono',
})

export function readAppearance(storage: Pick<Storage, 'getItem'>, prefersDark: boolean): Appearance {
  return withDefaults(chosen(storage), prefersDark)
}

// Reading window.localStorage itself throws when storage is blocked, so it is only touched inside these calls.
const browserStorage = { getItem: (key: string) => window.localStorage.getItem(key) }

function remember(change: Partial<Appearance>) {
  try {
    for (const [name, value] of Object.entries(change)) window.localStorage.setItem(KEYS[name as keyof Appearance], value)
  } catch {
    // Blocked or full storage: the choice still applies until the page is closed.
  }
}

/** The appearance on screen. Until the user picks a mode it follows the device, also while the app is open. */
export function useAppearance(): [Appearance, (change: Partial<Appearance>) => void] {
  const [picked, setPicked] = useState(() => chosen(browserStorage))
  const [prefersDark, setPrefersDark] = useState(() => window.matchMedia(DARK_DEVICE).matches)
  const appearance = withDefaults(picked, prefersDark)

  useEffect(() => {
    const device = window.matchMedia(DARK_DEVICE)
    const follow = () => setPrefersDark(device.matches)
    device.addEventListener('change', follow)
    // The device may have changed since the first render, before anything was listening.
    follow()
    return () => device.removeEventListener('change', follow)
  }, [])

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = appearance.theme
    document.documentElement.dataset.colour = appearance.colour
  }, [appearance.theme, appearance.colour])

  function change(next: Partial<Appearance>) {
    setPicked(now => ({ ...now, ...next }))
    remember(next)
  }
  return [appearance, change]
}
