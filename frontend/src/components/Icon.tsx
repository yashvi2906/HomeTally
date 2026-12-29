// Line icons from the mock-ups, all in one weight.
const PATHS = {
  plus: 'M12 5v14M5 12h14',
  overview: 'M4 4h7v9H4zM13 4h7v5h-7zM13 12h7v8h-7zM4 16h7v4H4z',
  entries: 'M4 8h15l-4-4M20 16H5l4 4',
  accounts: 'M4 7h15v12H4zM4 7l11-3v3M15 13h4',
  reports: 'M5 20V10M12 20V4M19 20v-7',
  // The mock-ups have no More button: three dots.
  more: 'M6 12a1 1 0 1 0-2 0a1 1 0 1 0 2 0zM13 12a1 1 0 1 0-2 0a1 1 0 1 0 2 0zM20 12a1 1 0 1 0-2 0a1 1 0 1 0 2 0z',
}

export type IconName = keyof typeof PATHS | 'appearance'

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg className="icon" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    {name === 'appearance'
      ? <><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></>
      : <path d={PATHS[name]}/>}
  </svg>
}
