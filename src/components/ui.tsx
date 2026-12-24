import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { periodLabel, shiftPeriod, type Period } from '../lib/date'

export function Ico({ icon, color, size }: { icon: string; color: string; size?: 'sm' | 'lg' }) {
  return (
    <span className={`ico ${size ?? ''}`} style={{ background: `color-mix(in srgb, ${color} 38%, transparent)` }}>
      {icon}
    </span>
  )
}

export function TopBar({ title, left, right }: { title: ReactNode; left?: ReactNode; right?: ReactNode }) {
  return (
    <div className="topbar">
      {left}
      <h1>{title}</h1>
      {right}
    </div>
  )
}

export function BackBtn() {
  return (
    <button className="icon-btn" onClick={() => history.back()} aria-label="返回">
      ‹
    </button>
  )
}

export function PeriodBar({ period, onChange, kinds = true }: { period: Period; onChange: (p: Period) => void; kinds?: boolean }) {
  return (
    <div className="period">
      {period.kind !== 'all' && <button className="arrow" onClick={() => onChange(shiftPeriod(period, -1))}>‹</button>}
      {kinds ? (
        <button className="label" onClick={() => onChange(cycleKind(period))}>{periodLabel(period)} ▾</button>
      ) : (
        <span className="label">{periodLabel(period)}</span>
      )}
      {period.kind !== 'all' && <button className="arrow" onClick={() => onChange(shiftPeriod(period, 1))}>›</button>}
    </div>
  )
}
function cycleKind(p: Period): Period {
  if (p.kind === 'month') return { kind: 'year', start: new Date(p.start.getFullYear(), 0, 1), end: new Date(p.start.getFullYear() + 1, 0, 1) }
  if (p.kind === 'year') return { kind: 'all', start: new Date(1970, 0, 1), end: new Date(2999, 0, 1) }
  const n = new Date()
  return { kind: 'month', start: new Date(n.getFullYear(), n.getMonth(), 1), end: new Date(n.getFullYear(), n.getMonth() + 1, 1) }
}

export function Sheet({ title, onClose, children, right }: { title: string; onClose: () => void; children: ReactNode; right?: ReactNode }) {
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="sheet-head">
          <button className="c-sub" onClick={onClose}>取消</button>
          <h3>{title}</h3>
          <span style={{ minWidth: 32, textAlign: 'right' }}>{right}</span>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map(([v, l]) => (
        <button key={v} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  )
}

const ToastCtx = createContext<(msg: string) => void>(() => {})
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(null), 2200)
    return () => clearTimeout(t)
  }, [msg])
  return (
    <ToastCtx.Provider value={setMsg}>
      {children}
      {msg && <div className="toast">{msg}</div>}
    </ToastCtx.Provider>
  )
}
export const useToast = () => useContext(ToastCtx)
