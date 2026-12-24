import { fmtCompact } from '../lib/money'

export function BarChart({ data, height = 150 }: { data: { label: string; exp: number; inc: number }[]; height?: number }) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.exp, d.inc)))
  const W = 320
  const step = W / Math.max(1, data.length)
  const bw = Math.min(14, step / 3)
  const h = height - 22
  return (
    <svg viewBox={`0 0 ${W} ${height}`} width="100%" role="img" aria-label="收支長條圖">
      <text x={0} y={10} fontSize={9} fill="var(--sub)">{fmtCompact(max)}</text>
      <line x1={0} x2={W} y1={h} y2={h} stroke="var(--line)" />
      {data.map((d, i) => {
        const x = i * step + step / 2
        const he = (d.exp / max) * (h - 14)
        const hi = (d.inc / max) * (h - 14)
        return (
          <g key={i}>
            <rect x={x - bw - 1} y={h - he} width={bw} height={he} rx={3} fill="var(--expense)" />
            <rect x={x + 1} y={h - hi} width={bw} height={hi} rx={3} fill="var(--income)" />
            <text x={x} y={height - 6} fontSize={10} textAnchor="middle" fill="var(--sub)">{d.label}</text>
          </g>
        )
      })}
    </svg>
  )
}

export function Donut({ parts, size = 180, center }: { parts: { value: number; color: string }[]; size?: number; center?: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0)
  const r = 70
  const c = 2 * Math.PI * r
  let acc = 0
  return (
    <svg viewBox="0 0 180 180" width={size} height={size} role="img" aria-label="類別占比圖">
      <circle cx={90} cy={90} r={r} fill="none" stroke="var(--line)" strokeWidth={24} />
      {total > 0 &&
        parts.map((p, i) => {
          const len = (p.value / total) * c
          const el = (
            <circle key={i} cx={90} cy={90} r={r} fill="none" stroke={p.color} strokeWidth={24}
              strokeDasharray={`${Math.max(0, len - 1)} ${c}`} strokeDashoffset={-acc} transform="rotate(-90 90 90)" />
          )
          acc += len
          return el
        })}
      {center && <text x={90} y={96} textAnchor="middle" fontSize={18} fontWeight={700} fill="var(--text)">{center}</text>}
    </svg>
  )
}
