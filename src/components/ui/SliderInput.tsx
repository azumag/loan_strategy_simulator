import { useState } from 'react'
import { LucideIcon } from 'lucide-react'

type SliderInputProps = {
  label: string
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step: number
  unit?: string
  note?: string
  className?: string
  icon?: LucideIcon
}

export function SliderInput({
  label, value, onChange, min, max, step, unit, note, className, icon: Icon,
}: SliderInputProps) {
  const pct = ((value - min) / (max - min)) * 100
  const [draft, setDraft] = useState<string | null>(null)

  const commitDraft = (text: string) => {
    const parsed = parseFloat(text)
    if (Number.isFinite(parsed)) {
      onChange(Math.min(max, Math.max(min, parsed)))
    }
    setDraft(null)
  }

  return (
    <div className={`card p-4 anim-slide ${className ?? ''}`}>
      <div className="flex items-center gap-2 mb-2">
        {Icon && <Icon size={14} style={{ color: 'var(--fg-3)' }} />}
        <label className="text-xs font-bold t-fg2">{label}</label>
        <div className="ml-auto flex items-baseline gap-1">
          <input
            type="number"
            className="kpi-num t-brand text-right bg-transparent border-b border-transparent focus:border-blue-400 focus:outline-none w-24"
            style={{ fontSize: 18 }}
            min={min}
            max={max}
            step={step}
            value={draft ?? value}
            onFocus={() => setDraft(String(value))}
            onChange={(e) => {
              setDraft(e.target.value)
              const parsed = parseFloat(e.target.value)
              if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
                onChange(parsed)
              }
            }}
            onBlur={(e) => commitDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitDraft((e.target as HTMLInputElement).value)
                ;(e.target as HTMLInputElement).blur()
              }
            }}
            aria-label={`${label}の数値入力`}
          />
          {unit && <span className="text-[10px] t-fg4">{unit}</span>}
        </div>
      </div>
      <input
        className="range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        aria-label={`${label}のスライダー`}
      />
      <div className="flex justify-between text-[10px] t-fg4 mt-1 font-mono">
        <span>{min}{unit}</span>
        <span className="t-fg3 font-semibold">{pct.toFixed(0)}%</span>
        <span>{max}{unit}</span>
      </div>
      {note && <p className="text-[11px] t-fg3 mt-2">{note}</p>}
    </div>
  )
}
