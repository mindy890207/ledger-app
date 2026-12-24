import { useState } from 'react'
import { BarChart, Donut } from '../components/charts'
import { TxList } from '../components/TxList'
import { Ico, PeriodBar, Seg, TopBar } from '../components/ui'
import { monthPeriod, type Period } from '../lib/date'
import { mainOf, totals, useLookup, useTxInPeriod } from '../lib/hooks'
import { fmtCompact, fmtMoney } from '../lib/money'
import type { Transaction } from '../types'

export function breakdown(txs: Transaction[], lk: ReturnType<typeof useLookup>, kind: 'expense' | 'income') {
  const byMain = new Map<number, { id: number; name: string; icon: string; color: string; total: number; n: number; subs: Map<number, { name: string; icon: string; total: number }> }>()
  for (const t of txs) {
    if (t.type !== kind || t.currency !== 'TWD') continue
    const v = kind === 'expense' ? -t.amount : t.amount
    const m = mainOf(lk.cat, t.categoryId)
    const mid = m?.id ?? 0
    const e = byMain.get(mid) ?? { id: mid, name: m?.name ?? '未分類', icon: m?.icon ?? '❔', color: m?.color ?? '#C7CCD6', total: 0, n: 0, subs: new Map() }
    e.total += v
    e.n++
    const sub = lk.cat.get(t.categoryId)
    const sid = sub && sub.parentId ? sub.id! : 0
    const s = e.subs.get(sid) ?? { name: sid ? sub!.name : '（主類別）', icon: sub?.icon ?? e.icon, total: 0 }
    s.total += v
    e.subs.set(sid, s)
    byMain.set(mid, e)
  }
  return [...byMain.values()].sort((a, b) => b.total - a.total)
}

export default function Reports() {
  const [period, setPeriod] = useState<Period>(() => monthPeriod(new Date()))
  const [kind, setKind] = useState<'expense' | 'income'>('expense')
  const [open, setOpen] = useState<number | null>(null)
  const txs = useTxInPeriod(period) ?? []
  const lk = useLookup()
  const rows = breakdown(txs, lk, kind)
  const total = rows.reduce((s, r) => s + r.total, 0)

  const months = period.kind === 'year'
    ? Array.from({ length: 12 }, (_, i) => {
        const p = `${period.start.getFullYear()}-${String(i + 1).padStart(2, '0')}`
        const t = totals(txs.filter((x) => x.date.startsWith(p)))
        return { label: String(i + 1), exp: t.expense, inc: t.income }
      })
    : null

  return (
    <>
      <TopBar title="報表" />
      <div className="page">
        <PeriodBar period={period} onChange={setPeriod} />
        <Seg value={kind} options={[['expense', '支出'], ['income', '收入']]} onChange={(k) => { setKind(k); setOpen(null) }} />
        <div className="card" style={{ marginTop: 12, display: 'flex', justifyContent: 'center' }}>
          <Donut parts={rows.map((r) => ({ value: r.total, color: r.color }))} center={fmtCompact(total)} />
        </div>
        {months && <div className="card"><BarChart data={months} /></div>}
        <div className="list">
          {rows.length === 0 && <div className="empty">沒有資料</div>}
          {rows.map((r) => (
            <div key={r.id}>
              <button className="row" onClick={() => setOpen(open === r.id ? null : r.id)}>
                <Ico icon={r.icon} color={r.color} />
                <div className="main">
                  <div className="title">{r.name} <span className="muted">{r.n} 筆</span></div>
                  <div className="bar" style={{ marginTop: 6 }}><i style={{ width: `${(r.total / (rows[0]?.total || 1)) * 100}%`, background: r.color }} /></div>
                </div>
                <div className="right">
                  <div className="amt">{fmtMoney(r.total)}</div>
                  <div className="muted">{total ? ((r.total / total) * 100).toFixed(1) : 0}%</div>
                </div>
              </button>
              {open === r.id && (
                <div style={{ background: 'var(--bg)', padding: '4px 0' }}>
                  {[...r.subs.values()].sort((a, b) => b.total - a.total).map((s) => (
                    <div key={s.name} className="kv" style={{ padding: '8px 18px 8px 68px' }}>
                      <span>{s.icon} {s.name}</span><span>{fmtMoney(s.total)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        {open !== null && (
          <>
            <div className="section-title">明細</div>
            <TxList txs={txs.filter((t) => t.type === kind && (mainOf(lk.cat, t.categoryId)?.id ?? 0) === open)} lk={lk} />
          </>
        )}
      </div>
    </>
  )
}
