import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Sheet, useToast } from '../components/ui'
import { db } from '../db'
import { useAccounts } from '../lib/hooks'
import type { Account } from '../types'

const COLORS = ['#F6C667', '#8FB8F2', '#C9A7E8', '#F4A77A', '#EF8A8A', '#9AD0A6', '#7FD1D1', '#F2A7C3', '#B8C26B', '#C7CCD6']
const ICONS = ['👛', '💵', '🏦', '💳', '🐷', '📈', '🪙', '💴', '🧧', '🏠', '🚗', '🎁']

export function AccountEditor({ id, onClose }: { id?: number; onClose: () => void }) {
  const toast = useToast()
  const all = useAccounts()
  const existing = useLiveQuery(() => (id ? db.accounts.get(id) : undefined), [id])
  if (id && !existing) return null
  return <Form key={existing?.id ?? 'new'} a={existing} groups={[...new Set(all.map((x) => x.group))]} order={all.length} onClose={onClose} toast={toast} />
}

function Form({ a, groups, order, onClose, toast }: { a?: Account; groups: string[]; order: number; onClose: () => void; toast: (s: string) => void }) {
  const [f, setF] = useState<Account>(a ?? { name: '', group: groups[0] ?? '現金', currency: 'TWD', icon: '🏦', color: COLORS[order % COLORS.length], initialBalance: 0, isCredit: false, archived: false, order })
  const set = <K extends keyof Account>(k: K, v: Account[K]) => setF({ ...f, [k]: v })
  const save = async () => {
    if (!f.name.trim()) return toast('請輸入名稱')
    await db.accounts.put({ ...f, name: f.name.trim(), group: f.group.trim() || '其他' })
    toast('已儲存')
    onClose()
  }
  const remove = async () => {
    const n = await db.transactions.where('accountId').equals(a!.id!).count()
    if (n > 0) return toast(`這個帳戶有 ${n} 筆紀錄，請改用封存`)
    if (!confirm('確定刪除帳戶？')) return
    await db.accounts.delete(a!.id!)
    onClose()
  }
  return (
    <Sheet title={a ? '編輯帳戶' : '新增帳戶'} onClose={onClose} right={<button className="c-acc" onClick={save}>儲存</button>}>
      <div className="hscroll">{ICONS.map((i) => <button key={i} className={`pill ${f.icon === i ? 'on' : ''}`} onClick={() => set('icon', i)}>{i}</button>)}</div>
      <div className="hscroll">{COLORS.map((c) => <button key={c} className="pill" onClick={() => set('color', c)} style={{ background: c, outline: f.color === c ? '3px solid var(--accent)' : 'none', width: 32, height: 32 }} />)}</div>
      <div className="fields">
        <div className="field"><label>名稱</label><input value={f.name} onChange={(e) => set('name', e.target.value)} /></div>
        <div className="field"><label>圖示</label><input value={f.icon} onChange={(e) => set('icon', e.target.value)} /></div>
        <div className="field"><label>分組</label><input list="groups" value={f.group} onChange={(e) => set('group', e.target.value)} />
          <datalist id="groups">{[...new Set(['現金', '銀行', '信用卡', '電子支付', '投資', ...groups])].map((g) => <option key={g} value={g} />)}</datalist>
        </div>
        <div className="field"><label>幣種</label><input value={f.currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} /></div>
        <div className="field"><label>初始餘額</label><input inputMode="decimal" value={f.initialBalance} onChange={(e) => set('initialBalance', Number(e.target.value) || 0)} /></div>
        <div className="field"><label>信用卡</label><input type="checkbox" checked={f.isCredit} onChange={(e) => set('isCredit', e.target.checked)} style={{ flex: 'none' }} /></div>
        {f.isCredit && <div className="field"><label>信用額度</label><input inputMode="decimal" value={f.creditLimit ?? ''} onChange={(e) => set('creditLimit', Number(e.target.value) || undefined)} /></div>}
        <div className="field"><label>封存</label><input type="checkbox" checked={f.archived} onChange={(e) => set('archived', e.target.checked)} style={{ flex: 'none' }} /></div>
      </div>
      <button className="btn" onClick={save}>儲存</button>
      {a && <button className="btn danger" onClick={remove} style={{ marginTop: 8 }}>刪除帳戶</button>}
    </Sheet>
  )
}
