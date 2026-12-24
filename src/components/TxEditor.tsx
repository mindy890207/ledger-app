import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { db } from '../db'
import { toLocalIso } from '../lib/date'
import { useAccounts, useCategories, useProjects } from '../lib/hooks'
import { round2 } from '../lib/money'
import type { Transaction, TxType } from '../types'
import { Ico, Seg, Sheet, useToast } from './ui'

type Open = (t?: Transaction, defaults?: Partial<Transaction>) => void
const Ctx = createContext<Open>(() => {})
export const useEditor = () => useContext(Ctx)

export function EditorProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ t?: Transaction; d?: Partial<Transaction>; k: number } | null>(null)
  const open: Open = (t, d) => setState({ t, d, k: Date.now() })
  return (
    <Ctx.Provider value={open}>
      {children}
      {state && <Editor key={state.k} tx={state.t} defaults={state.d} onClose={() => setState(null)} />}
    </Ctx.Provider>
  )
}

const TYPES: [TxType, string][] = [['expense', '支出'], ['income', '收入'], ['transfer', '轉帳'], ['receivable', '應收'], ['payable', '應付']]

function Editor({ tx, defaults, onClose }: { tx?: Transaction; defaults?: Partial<Transaction>; onClose: () => void }) {
  const toast = useToast()
  const accounts = useAccounts().filter((a) => !a.archived || a.id === tx?.accountId)
  const categories = useCategories()
  const projects = useProjects()
  const lastAcc = Number(localStorage.getItem('lastAccount') || 0)

  const [type, setType] = useState<TxType>(tx?.type ?? defaults?.type ?? 'expense')
  const [amount, setAmount] = useState(tx ? String(Math.abs(tx.amount)) : '')
  const [toAmount, setToAmount] = useState('')
  const [fromId, setFromId] = useState<number>(tx ? (tx.type === 'transfer' && tx.amount > 0 ? 0 : tx.accountId) : defaults?.accountId ?? lastAcc)
  const [toId, setToId] = useState<number>(tx?.type === 'transfer' && tx.amount > 0 ? tx.accountId : 0)
  const [catId, setCatId] = useState<number>(tx?.categoryId ?? 0)
  const [date, setDate] = useState((tx?.date ?? defaults?.date ?? toLocalIso(new Date())).slice(0, 16))
  const [name, setName] = useState(tx?.name ?? '')
  const [merchant, setMerchant] = useState(tx?.merchant ?? '')
  const [projectId, setProjectId] = useState<number>(tx?.projectId ?? defaults?.projectId ?? 0)
  const [tags, setTags] = useState((tx?.tags ?? []).join(', '))
  const [note, setNote] = useState(tx?.note ?? '')
  const [loadedLegs, setLoadedLegs] = useState(false)

  // Load the other transfer leg when editing a transfer.
  if (tx?.transferId && !loadedLegs) {
    setLoadedLegs(true)
    db.transactions.where('transferId').equals(tx.transferId).toArray().then((legs) => {
      const out = legs.find((l) => l.amount < 0)
      const inn = legs.find((l) => l.amount >= 0)
      setFromId(out?.accountId ?? 0)
      setToId(inn?.accountId ?? 0)
      setAmount(String(Math.abs(out?.amount ?? inn?.amount ?? 0)))
      if (out && inn && out.currency !== inn.currency) setToAmount(String(inn.amount))
    })
  }

  const effAcc = fromId || toId
  if (!effAcc && accounts.length && !tx) setFromId(accounts.find((a) => a.id === lastAcc)?.id ?? accounts[0].id!)

  const mains = categories.filter((c) => c.type === type && !c.parentId && !c.hidden)
  const selected = categories.find((c) => c.id === catId)
  const selMainId = selected ? selected.parentId || selected.id! : mains[0]?.id
  const [mainId, setMainId] = useState<number | undefined>(undefined)
  const curMain = mainId ?? selMainId
  const subs = categories.filter((c) => c.parentId === curMain && !c.hidden)
  // New record: pick a category automatically so nothing is saved uncategorized.
  if (!tx && !catId && curMain) {
    const first = subs[0]?.id ?? curMain
    if (first) setCatId(first)
  }
  const fromAcc = accounts.find((a) => a.id === fromId)
  const toAcc = accounts.find((a) => a.id === toId)
  const crossCur = type === 'transfer' && fromAcc && toAcc && fromAcc.currency !== toAcc.currency

  const tagList = useMemo(() => tags.split(/[,，]/).map((s) => s.trim().replace(/^#/, '')).filter(Boolean), [tags])

  const save = async () => {
    const v = round2(Number(amount))
    if (!v) return toast('請輸入金額')
    const iso = date.length === 16 ? `${date}:00` : date
    const base = { date: iso, categoryId: catId, projectId, name: name.trim(), merchant: merchant.trim(), tags: tagList, note: note.trim(), createdAt: tx?.createdAt ?? Date.now() }
    await db.transaction('rw', db.transactions, async () => {
      if (tx?.transferId) await db.transactions.where('transferId').equals(tx.transferId).delete()
      else if (tx?.id) await db.transactions.delete(tx.id)
      if (type === 'transfer') {
        if (!fromId && !toId) throw new Error('請選擇帳戶')
        const tid = tx?.transferId ?? `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
        if (fromId) await db.transactions.add({ ...base, type, amount: -v, currency: fromAcc!.currency, accountId: fromId, transferId: tid })
        if (toId) await db.transactions.add({ ...base, type, amount: crossCur ? round2(Number(toAmount) || v) : v, currency: toAcc!.currency, accountId: toId, transferId: tid })
      } else {
        const acc = accounts.find((a) => a.id === effAcc)
        if (!acc) throw new Error('請選擇帳戶')
        const out = type === 'expense' || type === 'receivable'
        const keepSign = tx && tx.type === type && (tx.amount < 0) !== out // imported refunds etc.
        const signed = keepSign ? Math.sign(tx!.amount) * v : out ? -v : v
        await db.transactions.add({ ...base, type, amount: signed, currency: acc.currency, accountId: acc.id! })
      }
    }).then(
      () => {
        if (effAcc) localStorage.setItem('lastAccount', String(fromId || toId))
        toast(tx ? '已更新' : '已記一筆')
        onClose()
      },
      (e: Error) => toast(e.message),
    )
  }

  const remove = async () => {
    if (!tx || !confirm('確定刪除這筆紀錄？')) return
    if (tx.transferId) await db.transactions.where('transferId').equals(tx.transferId).delete()
    else await db.transactions.delete(tx.id!)
    toast('已刪除')
    onClose()
  }

  const types = tx?.type === 'system' ? [...TYPES, ['system', '系統'] as [TxType, string]] : TYPES
  return (
    <Sheet title={tx ? '編輯紀錄' : '記一筆'} onClose={onClose} right={<button className="c-acc" onClick={save}>儲存</button>}>
      <Seg value={type} options={types} onChange={(t) => { setType(t); setCatId(0); setMainId(undefined) }} />
      <div className="amount-input">
        <span>{(type === 'transfer' ? fromAcc ?? toAcc : accounts.find((a) => a.id === effAcc))?.currency ?? 'TWD'}</span>
        <input inputMode="decimal" placeholder="0" value={amount} autoFocus={!tx} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
          className={type === 'income' || type === 'payable' ? 'c-inc' : type === 'transfer' ? '' : 'c-exp'} />
      </div>

      {mains.length > 0 && (
        <>
          <div className="hscroll">
            {mains.map((m) => (
              <button key={m.id} className={`pill ${m.id === curMain ? 'on' : ''}`} onClick={() => { setMainId(m.id); setCatId(categories.find((c) => c.parentId === m.id && !c.hidden)?.id ?? m.id!) }}>
                <span>{m.icon}</span>{m.name}
              </button>
            ))}
          </div>
          {subs.length > 0 && (
            <div className="card">
              <div className="grid-cats">
                {subs.map((c) => (
                  <button key={c.id} className={c.id === catId ? 'on' : ''} onClick={() => setCatId(c.id!)}>
                    <Ico icon={c.icon} color={c.color} />
                    <span>{c.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <div className="fields">
        {type === 'transfer' ? (
          <>
            <div className="field"><label>轉出</label>
              <select value={fromId} onChange={(e) => setFromId(Number(e.target.value))}>
                <option value={0}>（無）</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div className="field"><label>轉入</label>
              <select value={toId} onChange={(e) => setToId(Number(e.target.value))}>
                <option value={0}>（無）</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            {crossCur && (
              <div className="field"><label>轉入金額</label>
                <input inputMode="decimal" placeholder={`${toAcc!.currency}`} value={toAmount} onChange={(e) => setToAmount(e.target.value)} />
              </div>
            )}
          </>
        ) : (
          <div className="field"><label>帳戶</label>
            <select value={effAcc} onChange={(e) => setFromId(Number(e.target.value))}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
        )}
        <div className="field"><label>時間</label><input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div className="field"><label>名稱</label><input placeholder={selected?.name ?? '選填'} value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="field"><label>商家</label><input placeholder="選填" value={merchant} onChange={(e) => setMerchant(e.target.value)} /></div>
        <div className="field"><label>專案</label>
          <select value={projectId} onChange={(e) => setProjectId(Number(e.target.value))}>
            <option value={0}>（無）</option>
            {projects.filter((p) => !p.archived || p.id === projectId).map((p) => <option key={p.id} value={p.id}>{p.icon} {p.name}</option>)}
          </select>
        </div>
        <div className="field"><label>標籤</label><input placeholder="用逗號分隔" value={tags} onChange={(e) => setTags(e.target.value)} /></div>
        <div className="field"><label>備註</label><textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></div>
      </div>
      <button className="btn" onClick={save}>儲存</button>
      {tx && <button className="btn danger" onClick={remove} style={{ marginTop: 8 }}>刪除這筆</button>}
    </Sheet>
  )
}
