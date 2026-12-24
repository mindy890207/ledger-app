import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { BarChart } from '../components/charts'
import { TxList } from '../components/TxList'
import { PeriodBar, TopBar } from '../components/ui'
import { db } from '../db'
import { dayKey, monthPeriod, toLocalIso, type Period } from '../lib/date'
import { totals, useAccounts, useBalances, useLookup, useTxInPeriod } from '../lib/hooks'
import { fmtMoney } from '../lib/money'
import type { Transaction } from '../types'

export default function Overview() {
  const [period, setPeriod] = useState<Period>(() => monthPeriod(new Date()))
  const [day, setDay] = useState<string | null>(null)
  const txs = useTxInPeriod(period) ?? []
  const lk = useLookup()
  const accounts = useAccounts()
  const balances = useBalances()
  const t = totals(txs)
  const net = accounts.filter((a) => a.currency === 'TWD' && !a.archived).reduce((s, a) => s + (balances.get(a.id!) ?? 0), 0)

  const trendStart = new Date(period.start.getFullYear(), period.start.getMonth() - 5, 1)
  const trend = useLiveQuery(async () => {
    const rows = await db.transactions.where('date').between(toLocalIso(trendStart), toLocalIso(new Date(period.start.getFullYear(), period.start.getMonth() + 1, 1))).toArray()
    return Array.from({ length: 6 }, (_, i) => {
      const s = new Date(trendStart.getFullYear(), trendStart.getMonth() + i, 1)
      const p = toLocalIso(s).slice(0, 7)
      const tt = totals(rows.filter((r) => r.date.startsWith(p)))
      return { label: `${s.getMonth() + 1}月`, exp: tt.expense, inc: tt.income }
    })
  }, [period.start.getTime()]) ?? []

  const shown = day ? txs.filter((x) => dayKey(x.date) === day) : txs
  return (
    <>
      <TopBar title="概覽" />
      <div className="page">
        <PeriodBar period={period} onChange={(p) => { setPeriod(p); setDay(null) }} />
        <div className="stats">
          <div className="stat"><div className="k">淨資產</div><div className="v c-net">{fmtMoney(net)}</div></div>
          <div className="stat"><div className="k">支出</div><div className="v c-exp">{fmtMoney(-t.expense)}</div></div>
          <div className="stat"><div className="k">收入</div><div className="v c-inc">{fmtMoney(t.income, 'TWD', { sign: true })}</div></div>
        </div>
        {period.kind === 'month' && (
          <>
            <div className="card"><BarChart data={trend} /></div>
            <div className="card"><Calendar period={period} txs={txs} selected={day} onSelect={setDay} /></div>
          </>
        )}
        <div className="section-title">
          {day ? `${day.replace(/-/g, '/')} 的紀錄` : '交易明細'}
          <span className="badge">{shown.length}</span>
          {day && <button className="more" onClick={() => setDay(null)}>看整月</button>}
        </div>
        <TxList txs={shown} lk={lk} limit={day ? undefined : 200} />
      </div>
    </>
  )
}

function Calendar({ period, txs, selected, onSelect }: { period: Period; txs: Transaction[]; selected: string | null; onSelect: (d: string | null) => void }) {
  const y = period.start.getFullYear()
  const m = period.start.getMonth()
  const first = new Date(y, m, 1)
  const offset = (first.getDay() + 6) % 7 // Monday first
  const days = new Date(y, m + 1, 0).getDate()
  const today = toLocalIso(new Date()).slice(0, 10)
  const mark = new Map<string, { e: boolean; i: boolean }>()
  for (const t of txs) {
    const k = dayKey(t.date)
    const v = mark.get(k) ?? { e: false, i: false }
    if (t.type === 'expense') v.e = true
    if (t.type === 'income') v.i = true
    mark.set(k, v)
  }
  const cells = Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, i) => new Date(y, m, i - offset + 1))
  return (
    <div className="cal">
      {['一', '二', '三', '四', '五', '六', '日'].map((w) => <div key={w} className="wd">{w}</div>)}
      {cells.map((d, i) => {
        const k = toLocalIso(d).slice(0, 10)
        const out = d.getMonth() !== m
        const mk = mark.get(k)
        const cls = [out && 'out', k === today && 'today', k === selected && 'sel', i % 7 === 5 && 'sat', i % 7 === 6 && 'sun'].filter(Boolean).join(' ')
        return (
          <button key={k} className={cls} disabled={out} onClick={() => onSelect(k === selected ? null : k)}>
            {d.getDate()}
            {mk && !out && <span className={`dot ${!mk.e && mk.i ? 'inc' : ''}`} />}
          </button>
        )
      })}
    </div>
  )
}
