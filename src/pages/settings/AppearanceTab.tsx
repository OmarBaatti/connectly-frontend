import { useTheme, type Theme } from '../../theme/theme'

const CHOICES: { id: Theme; label: string; swatch: string }[] = [
  { id: 'dark', label: 'Dark', swatch: 'linear-gradient(135deg, #071326, #0d2a52)' },
  { id: 'light', label: 'Light', swatch: 'linear-gradient(135deg, #eaf4ff, #b4d4f2)' },
]

export function AppearanceTab() {
  const { theme, setTheme } = useTheme()

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 text-sm font-medium text-ink-soft">Theme</legend>
      <div className="flex gap-4">
        {CHOICES.map((choice) => (
          <label key={choice.id} className="flex cursor-pointer flex-col gap-2">
            <input
              type="radio"
              name="theme"
              value={choice.id}
              checked={theme === choice.id}
              onChange={() => setTheme(choice.id)}
              className="peer sr-only"
            />
            <span
              aria-hidden
              style={{ background: choice.swatch }}
              className="block h-20 w-32 rounded-2xl border-2 border-edge transition peer-checked:border-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand"
            />
            <span className="text-sm text-ink-soft peer-checked:text-ink">{choice.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
