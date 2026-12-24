import { useLiveQuery } from 'dexie-react-hooks'
import { useDeferredValue, useState } from 'react'
import { TxList } from '../components/TxList'
import { BackBtn, TopBar } from '../components/ui'
import { db } from '../db'
import { totals, useLookup } from '../lib/hooks'
import { fmtMoney } from '../lib/money'

export default function Search() {
  const [q, setQ] = useState('')
  const dq = useDeferredValue(q.trim().toLowerCase())
  const lk = useLookup()
  const res = useLiveQuery(async () => {
    if (!dq) return []
    const terms = dq.split(/\s+/)
    const all = await db.transactions.orderBy('date').reverse().toArray()
    return all.filter((t) => {
      const c = lk.cat.get(t.categoryId)
      const parent = c?.parentId ? lk.cat.get(c.parentId) : undefined
      const hay = [t.name, t.merchant, t.note, t.tags.join(' '), c?.name, parent?.name, lk.acc.get(t.accountId)?.name, lk.proj.get(t.projectId)?.name, String(Math.abs(t.amount))]
        .join(' ').toLowerCase()
      return terms.every((x) => hay.includes(x))
    })
  }, [dq, lk.cat.size, lk.acc.size, lk.proj.size]) ?? []
  const t = totals(res)
  return (
    <>
      <TopBar left={<BackBtn />} title="搜尋" />
      <div className="page">
        <input className="search" autoFocus type="search" placeholder="名稱、商家、類別、標籤、金額…" value={q} onChange={(e) => setQ(e.target.value)} />
        {dq && <div className="muted" style={{ marginBottom: 6 }}>找到 {res.length} 筆 · 支出 {fmtMoney(-t.expense)} · 收入 {fmtMoney(t.income)}</div>}
        {dq && <TxList txs={res} lk={lk} limit={300} empty="找不到符合的紀錄" />}
      </div>
    </>
  )
}
