const pad = (n: number) => String(n).padStart(2, '0')
export const WEEKDAYS = ['週日', '週一', '週二', '週三', '週四', '週五', '週六']

export function toLocalIso(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
export function dayKey(iso: string) {
  return iso.slice(0, 10)
}
export function parseIso(iso: string) {
  const [d, t = '00:00:00'] = iso.split('T')
  const [y, m, dd] = d.split('-').map(Number)
  const [h, mi, s] = t.split(':').map(Number)
  return new Date(y, m - 1, dd, h || 0, mi || 0, s || 0)
}
export function fmtDay(key: string) {
  const d = parseIso(key)
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${WEEKDAYS[d.getDay()]}`
}
export function fmtDate(d: Date) {
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}
export function fmtTime(iso: string) {
  return iso.slice(11, 16)
}

export type PeriodKind = 'month' | 'year' | 'all'
export interface Period {
  kind: PeriodKind
  start: Date // inclusive
  end: Date // exclusive
}
export function monthPeriod(base: Date, offset = 0): Period {
  const start = new Date(base.getFullYear(), base.getMonth() + offset, 1)
  return { kind: 'month', start, end: new Date(start.getFullYear(), start.getMonth() + 1, 1) }
}
export function yearPeriod(base: Date, offset = 0): Period {
  const start = new Date(base.getFullYear() + offset, 0, 1)
  return { kind: 'year', start, end: new Date(start.getFullYear() + 1, 0, 1) }
}
export function allPeriod(): Period {
  return { kind: 'all', start: new Date(1970, 0, 1), end: new Date(2999, 0, 1) }
}
export function shiftPeriod(p: Period, dir: number): Period {
  if (p.kind === 'month') return monthPeriod(p.start, dir)
  if (p.kind === 'year') return yearPeriod(p.start, dir)
  return p
}
export function periodLabel(p: Period) {
  if (p.kind === 'all') return '全部期間'
  if (p.kind === 'year') return `${p.start.getFullYear()} 年`
  return `${p.start.getFullYear()} 年 ${p.start.getMonth() + 1} 月`
}
export function periodRange(p: Period): [string, string] {
  return [toLocalIso(p.start), toLocalIso(p.end)]
}
export function relDays(iso: string) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const d = parseIso(iso.slice(0, 10))
  const diff = Math.round((d.getTime() - today.getTime()) / 86400000)
  if (diff === 0) return '今天'
  if (diff === 1) return '明天'
  if (diff === -1) return '昨天'
  return diff > 0 ? `${diff} 天後` : `${-diff} 天前`
}
