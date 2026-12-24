import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { AccountEditor } from './AccountEditor'
import { useEditor } from '../components/TxEditor'
import { TxList } from '../components/TxList'
import { BackBtn, Ico, PeriodBar, TopBar } from '../components/ui'
import { db } from '../db'
import { monthPeriod, periodRange, type Period } from '../lib/date'
import { useBalances, useLookup } from '../lib/hooks'
import { fmtMoney } from '../lib/money'

export default function AccountDetail() {
  const id = Number(useParams().id)
  const acc = useLiveQuery(() => db.accounts.get(id), [id])
  const [period, setPeriod] = useState<Period>(() => monthPeriod(new Date()))
  const [edit, setEdit] = useState(false)
  const [a, b] = periodRange(period)
  const txs = useLiveQuery(async () => (await db.transactions.where('accountId').equals(id).filter((t) => t.date >= a && t.date < b).toArray()).sort((x, y) => (x.date < y.date ? 1 : -1)), [id, a, b]) ?? []
  const count = useLiveQuery(() => db.transactions.where('accountId').equals(id).count(), [id])
  const balances = useBalances()
  const lk = useLookup()
  const open = useEditor()
  if (!acc) return null
  const out = txs.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0)
  const inn = txs.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0)
  const bal = balances.get(id) ?? 0
  return (
    <>
      <TopBar left={<BackBtn />} title={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Ico icon={acc.icon} color={acc.color} size="sm" />{acc.name}</span>}
        right={<button className="icon-btn" onClick={() => setEdit(true)} aria-label="編輯帳戶">⚙︎</button>} />
      <div className="page">
        <div className="card">
          <div className="kv"><span>目前餘額</span><span style={{ fontWeight: 700, color: bal < 0 ? 'var(--expense)' : 'var(--income)' }}>{fmtMoney(bal, acc.currency)}</span></div>
          {acc.isCredit && acc.creditLimit ? <div className="kv"><span>可用額度</span><span>{fmtMoney(acc.creditLimit + Math.min(0, bal), acc.currency)}</span></div> : null}
          <div className="kv"><span>分組</span><span>{acc.group}</span></div>
          <div className="kv"><span>幣種</span><span>{acc.currency}</span></div>
          <div className="kv"><span>記帳筆數</span><span>{count ?? 0}</span></div>
        </div>
        <PeriodBar period={period} onChange={setPeriod} />
        <div className="stats" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
          <div className="stat"><div className="k">流出</div><div className="v c-exp">{fmtMoney(out, acc.currency)}</div></div>
          <div className="stat"><div className="k">流入</div><div className="v c-inc">{fmtMoney(inn, acc.currency, { sign: true })}</div></div>
          <div className="stat"><div className="k">淨變動</div><div className="v c-net">{fmtMoney(out + inn, acc.currency, { sign: true })}</div></div>
        </div>
        <button className="btn ghost" onClick={() => open(undefined, { accountId: id })} style={{ marginBottom: 4 }}>＋ 在這個帳戶記一筆</button>
        <TxList txs={txs} lk={lk} />
      </div>
      {edit && <AccountEditor id={id} onClose={() => setEdit(false)} />}
    </>
  )
}
