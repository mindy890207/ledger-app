const SYMBOL: Record<string, string> = { TWD: '$', USD: 'US$', JPY: '¥', EUR: '€', KRW: '₩', CNY: 'CN¥', HKD: 'HK$', GBP: '£' }

export function fmtMoney(n: number, currency = 'TWD', opts: { sign?: boolean; abs?: boolean } = {}) {
  const v = opts.abs ? Math.abs(n) : n
  const neg = v < 0
  const digits = Math.abs(v) % 1 === 0 ? 0 : 2
  const body = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: 2 })
  const sym = SYMBOL[currency] ?? currency + ' '
  const sign = neg ? '−' : opts.sign && v > 0 ? '+' : ''
  return `${sign}${sym}${body}`
}

export function fmtCompact(n: number) {
  const a = Math.abs(n)
  const s = n < 0 ? '−' : ''
  if (a >= 1e6) return `${s}${(a / 1e6).toFixed(2).replace(/\.?0+$/, '')}M`
  if (a >= 1e3) return `${s}${(a / 1e3).toFixed(1).replace(/\.0$/, '')}K`
  return `${s}${Math.round(a)}`
}

export function round2(n: number) {
  return Math.round(n * 100) / 100
}
