import { dayKey, fmtDay, fmtTime } from '../lib/date'
import { mainOf, type Lookup } from '../lib/hooks'
import { fmtMoney } from '../lib/money'
import type { Transaction } from '../types'
import { TX_TYPE_LABEL } from '../types'
import { useEditor } from './TxEditor'
import { Ico } from './ui'

export function TxRow({ t, lk, showTime = true }: { t: Transaction; lk: Lookup; showTime?: boolean }) {
  const edit = useEditor()
  const cat = lk.cat.get(t.categoryId)
  const main = mainOf(lk.cat, t.categoryId)
  const acc = lk.acc.get(t.accountId)
  const title = t.name || cat?.name || TX_TYPE_LABEL[t.type]
  const subParts = [showTime ? fmtTime(t.date) : '', t.name && cat && cat.name !== t.name ? cat.name : '', t.merchant, t.note.split('\n')[0]].filter(Boolean)
  const cls = t.type === 'transfer' ? 'c-sub' : t.amount < 0 ? 'c-exp' : 'c-inc'
  return (
    <button className="row" onClick={() => edit(t)}>
      <Ico icon={cat?.icon ?? (t.type === 'transfer' ? '🔁' : '🧾')} color={main?.color ?? '#C7CCD6'} />
      <div className="main">
        <div className="title">{title}</div>
        {subParts.length > 0 && <div className="subt">{subParts.join(' · ')}</div>}
      </div>
      <div className="right">
        <div className={`amt ${cls}`}>{fmtMoney(t.amount, t.currency, { sign: true })}</div>
        {acc && <span className="chip">{acc.name}</span>}
      </div>
    </button>
  )
}

export function TxList({ txs, lk, limit, empty = '這段期間沒有紀錄' }: { txs: Transaction[]; lk: Lookup; limit?: number; empty?: string }) {
  const shown = limit ? txs.slice(0, limit) : txs
  if (!shown.length) return <div className="empty">{empty}</div>
  const groups: [string, Transaction[]][] = []
  for (const t of shown) {
    const k = dayKey(t.date)
    const last = groups[groups.length - 1]
    if (last && last[0] === k) last[1].push(t)
    else groups.push([k, [t]])
  }
  return (
    <>
      {groups.map(([k, list]) => {
        const sum = list.filter((t) => t.type === 'expense' || t.type === 'income').reduce((s, t) => s + (t.currency === 'TWD' ? t.amount : 0), 0)
        return (
          <div key={k}>
            <div className="day-head">
              <span>{fmtDay(k)}</span>
              {sum !== 0 && <span>{fmtMoney(sum, 'TWD', { sign: true })}</span>}
            </div>
            <div className="list">{list.map((t) => <TxRow key={t.id} t={t} lk={lk} />)}</div>
          </div>
        )
      })}
    </>
  )
}
