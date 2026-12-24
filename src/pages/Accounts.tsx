import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AccountEditor } from './AccountEditor'
import { Ico, TopBar } from '../components/ui'
import { useAccounts, useBalances } from '../lib/hooks'
import { fmtCompact, fmtMoney } from '../lib/money'

export default function Accounts() {
  const accounts = useAccounts()
  const balances = useBalances()
  const [editing, setEditing] = useState<number | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())

  const active = accounts.filter((a) => showArchived || !a.archived)
  let assets = 0
  let debts = 0
  for (const a of accounts) {
    if (a.archived || a.currency !== 'TWD') continue
    const b = balances.get(a.id!) ?? 0
    if (b >= 0) assets += b
    else debts += -b
  }
  const groups = new Map<string, typeof accounts>()
  for (const a of active) groups.set(a.group, [...(groups.get(a.group) ?? []), a])

  return (
    <>
      <TopBar title="帳戶" right={<button className="icon-btn" onClick={() => setEditing(0)} aria-label="新增帳戶">＋</button>} />
      <div className="page">
        <div className="hero">
          <div className="muted">總額（TWD）</div>
          <div className={`total ${assets - debts < 0 ? 'neg' : ''}`}>{fmtCompact(assets - debts)}</div>
          <div className="sub"><span>總資產 <b className="c-inc">{fmtCompact(assets)}</b></span><span>總負債 <b className="c-exp">{fmtCompact(debts)}</b></span></div>
        </div>
        {[...groups].map(([g, list]) => {
          const sum = list.filter((a) => a.currency === 'TWD').reduce((s, a) => s + (balances.get(a.id!) ?? 0), 0)
          const isC = collapsed.has(g)
          return (
            <div key={g}>
              <button className="section-title" style={{ width: '100%' }} onClick={() => {
                const n = new Set(collapsed)
                if (isC) n.delete(g)
                else n.add(g)
                setCollapsed(n)
              }}>
                <span className="c-sub">{isC ? '＋' : '－'}</span>{g} ({list.length})
                <span className="more">{fmtMoney(sum, 'TWD', { sign: true })}</span>
              </button>
              {!isC && (
                <div className="list">
                  {list.map((a) => {
                    const b = balances.get(a.id!) ?? 0
                    return (
                      <Link key={a.id} to={`/accounts/${a.id}`} className="row">
                        <Ico icon={a.icon} color={a.color} />
                        <div className="main">
                          <div className="title">{a.name}{a.archived && <span className="muted">（已封存）</span>}</div>
                          {a.isCredit && a.creditLimit ? <div className="subt">可用額度 {fmtMoney(a.creditLimit + Math.min(0, b), a.currency)}</div> : null}
                        </div>
                        <div className={`amt ${b < 0 ? 'c-exp' : 'c-inc'}`}>{fmtMoney(b, a.currency)}</div>
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
        {accounts.some((a) => a.archived) && (
          <button className="btn ghost" onClick={() => setShowArchived(!showArchived)}>{showArchived ? '隱藏封存帳戶' : '顯示封存帳戶'}</button>
        )}
      </div>
      {editing !== null && <AccountEditor id={editing || undefined} onClose={() => setEditing(null)} />}
    </>
  )
}
