import { UI_COLOURS, type Appearance, type Theme, type UiColour } from '../appearance'
import { Icon } from './Icon'
import { useMenu } from './useMenu'

const MODES: Record<Theme, string> = { light: 'Light', dark: 'Dark' }
const COLOURS: Record<UiColour, string> = { mono: 'Black and white', green: 'Green', teal: 'Teal', blue: 'Blue', plum: 'Plum', red: 'Red', orange: 'Orange' }

export type AppearanceMenuProps = { appearance: Appearance; onAppearanceChange: (change: Partial<Appearance>) => void }

/** The Appearance button and its panel. The panel places itself against the nearest positioned parent. */
export function AppearanceMenu({ appearance, onAppearanceChange }: AppearanceMenuProps) {
  const menu = useMenu()
  return <div {...menu.rootProps}>
    <button {...menu.buttonProps} className="appearance-button">
      <Icon name="appearance" size={18}/><span className="appearance-label">Appearance</span>
    </button>
    {menu.open && <div className="shell-menu appearance-menu" role="group" aria-label="Appearance">
      <span className="appearance-heading">Mode</span>
      <div className="appearance-modes">
        {(Object.keys(MODES) as Theme[]).map(theme => <button key={theme} type="button" className="appearance-mode"
          aria-pressed={appearance.theme === theme} onClick={() => onAppearanceChange({ theme })}>{MODES[theme]}</button>)}
      </div>
      <div className="appearance-colour-head">
        <span className="appearance-heading">Colour</span>
        <span className="appearance-colour-name">{COLOURS[appearance.colour]}</span>
      </div>
      <div className="appearance-colours">
        {UI_COLOURS.map(colour => <button key={colour} type="button" className="appearance-swatch" aria-label={COLOURS[colour]} title={COLOURS[colour]}
          aria-pressed={appearance.colour === colour} onClick={() => onAppearanceChange({ colour })}>
          <span style={{ background: colour === 'mono' ? 'var(--ink)' : `var(--${colour})` }}/>
        </button>)}
      </div>
    </div>}
  </div>
}
