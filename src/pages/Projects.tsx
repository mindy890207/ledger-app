import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { TxList } from '../components/TxList'
import { BackBtn, Ico, Sheet, TopBar, useToast } from '../components/ui'
import { db } from '../db'
import { totals, useLookup, useProjects } from '../lib/hooks'
import { fmtMoney } from '../lib/money'
import type { Project } from '../types'
import { breakdown } from './Reports'

export default function Projects() {
  const projects = useProjects()
  const stats = useLiveQuery(async () => {
    const m = new Map<number, { n: number; exp: number }>()
    await db.transactions.where('projectId').above(0).each((t) => {
      const e = m.get(t.projectId) ?? { n: 0, exp: 0 }
      e.n++
      if (t.type === 'expense' && t.currency === 'TWD') e.exp += -t.amount
      m.set(t.projectId, e)
    })
    return m
  }, []) ?? new Map()
  const [edit, setEdit] = useState<Project | null | undefined>(undefined)
  return (
    <>
      <TopBar left={<BackBtn />} title="專案" right={<button className="icon-btn" onClick={() => setEdit(null)} aria-label="新增專案">＋</button>} />
      <div className="page">
        {projects.length === 0 && <div className="empty">還沒有專案。專案可以把一次旅行、一個年度或一件事的花費放在一起看。</div>}
        <div className="list">
          {projects.map((p) => {
            const s = stats.get(p.id!) ?? { n: 0, exp: 0 }
            return (
              <Link key={p.id} to={`/projects/${p.id}`} className="row">
                <Ico icon={p.icon} color={p.color} />
                <div className="main"><div className="title">{p.name}{p.archived && <span className="muted">（已封存）</span>}</div><div className="subt">{s.n} 筆紀錄</div></div>
                <div className="amt c-exp">{fmtMoney(-s.exp)}</div>
              </Link>
            )
          })}
        </div>
      </div>
      {edit !== undefined && <ProjectEditor p={edit ?? undefined} onClose={() => setEdit(undefined)} />}
    </>
  )
}

export function ProjectDetail() {
  const id = Number(useParams().id)
  const p = useLiveQuery(() => db.projects.get(id), [id])
  const txs = useLiveQuery(async () => (await db.transactions.where('projectId').equals(id).toArray()).sort((a, b) => (a.date < b.date ? 1 : -1)), [id]) ?? []
  const lk = useLookup()
  const [edit, setEdit] = useState(false)
  if (!p) return null
  const t = totals(txs)
  const rows = breakdown(txs, lk, 'expense')
  const first = txs[txs.length - 1]?.date.slice(0, 10).replace(/-/g, '/')
  const last = txs[0]?.date.slice(0, 10).replace(/-/g, '/')
  return (
    <>
      <TopBar left={<BackBtn />} title={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Ico icon={p.icon} color={p.color} size="sm" />{p.name}</span>}
        right={<button className="icon-btn" onClick={() => setEdit(true)} aria-label="編輯專案">⚙︎</button>} />
      <div className="page">
        {first && <div className="muted" style={{ textAlign: 'center', marginBottom: 8 }}>{first} – {last}</div>}
        <div className="card">
          {[['支出', t.nExp, -t.expense, 'var(--expense)'], ['收入', t.nInc, t.income, 'var(--income)'], ['總計', t.nExp + t.nInc, t.net, 'var(--net)']].map(([k, n, v, c]) => (
            <div key={k as string} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0' }}>
              <span style={{ width: 36 }}>{k}</span>
              <span className="badge" style={{ background: c as string }}>{n}</span>
              <div className="bar" style={{ flex: 1 }}><i style={{ width: `${Math.min(100, Math.abs(v as number) / Math.max(1, t.expense, t.income) * 100)}%`, background: c as string }} /></div>
              <b style={{ color: c as string, minWidth: 90, textAlign: 'right' }}>{fmtMoney(v as number, 'TWD', { sign: true })}</b>
            </div>
          ))}
        </div>
        {rows.length > 0 && (
          <>
            <div className="section-title">各類別</div>
            <div className="list">
              {rows.map((r) => (
                <div key={r.id} className="row">
                  <Ico icon={r.icon} color={r.color} />
                  <div className="main"><div className="title">{r.name}</div><div className="subt">{r.n} 筆紀錄</div></div>
                  <div className="amt c-exp">{fmtMoney(-r.total)}</div>
                </div>
              ))}
            </div>
          </>
        )}
        <div className="section-title">交易明細</div>
        <TxList txs={txs} lk={lk} />
      </div>
      {edit && <ProjectEditor p={p} onClose={() => setEdit(false)} />}
    </>
  )
}

const COLORS = ['#F6C667', '#8FB8F2', '#C9A7E8', '#F4A77A', '#EF8A8A', '#9AD0A6', '#7FD1D1', '#F2A7C3']
const ICONS = ['📁', '🧳', '✈️', '🏠', '🎓', '💍', '👶', '🐶', '🎄', '📊', '🚗', '💼']

function ProjectEditor({ p, onClose }: { p?: Project; onClose: () => void }) {
  const toast = useToast()
  const [f, setF] = useState<Project>(p ?? { name: '', icon: '📁', color: COLORS[0], archived: false, order: Date.now() })
  const save = async () => {
    if (!f.name.trim()) return toast('請輸入名稱')
    await db.projects.put({ ...f, name: f.name.trim() })
    onClose()
  }
  const remove = async () => {
    if (!confirm('刪除專案？紀錄本身會保留，只是不再屬於這個專案。')) return
    await db.transaction('rw', db.projects, db.transactions, async () => {
      await db.transactions.where('projectId').equals(p!.id!).modify({ projectId: 0 })
      await db.projects.delete(p!.id!)
    })
    history.back()
    onClose()
  }
  return (
    <Sheet title={p ? '編輯專案' : '新增專案'} onClose={onClose} right={<button className="c-acc" onClick={save}>儲存</button>}>
      <div className="hscroll">{ICONS.map((i) => <button key={i} className={`pill ${f.icon === i ? 'on' : ''}`} onClick={() => setF({ ...f, icon: i })}>{i}</button>)}</div>
      <div className="hscroll">{COLORS.map((c) => <button key={c} className="pill" onClick={() => setF({ ...f, color: c })} style={{ background: c, outline: f.color === c ? '3px solid var(--accent)' : 'none', width: 32, height: 32 }} />)}</div>
      <div className="fields">
        <div className="field"><label>名稱</label><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div className="field"><label>圖示</label><input value={f.icon} onChange={(e) => setF({ ...f, icon: e.target.value })} /></div>
        <div className="field"><label>封存</label><input type="checkbox" style={{ flex: 'none' }} checked={f.archived} onChange={(e) => setF({ ...f, archived: e.target.checked })} /></div>
      </div>
      <button className="btn" onClick={save}>儲存</button>
      {p && <button className="btn danger" onClick={remove} style={{ marginTop: 8 }}>刪除專案</button>}
    </Sheet>
  )
}
