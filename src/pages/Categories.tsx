import { useState } from 'react'
import { BackBtn, Ico, Seg, Sheet, TopBar, useToast } from '../components/ui'
import { db } from '../db'
import { useCategories } from '../lib/hooks'
import type { Category, TxType } from '../types'

const TYPES: [TxType, string][] = [['expense', '支出'], ['income', '收入'], ['transfer', '轉帳'], ['receivable', '應收'], ['payable', '應付'], ['system', '系統']]
const COLORS = ['#F6C667', '#8FB8F2', '#C9A7E8', '#F4A77A', '#EF8A8A', '#9AD0A6', '#7FD1D1', '#F2A7C3', '#B8C26B', '#C7CCD6']

export default function Categories() {
  const all = useCategories()
  const [type, setType] = useState<TxType>('expense')
  const [mainId, setMainId] = useState<number | null>(null)
  const [edit, setEdit] = useState<Partial<Category> | null>(null)
  const mains = all.filter((c) => c.type === type && !c.parentId)
  const main = mains.find((m) => m.id === mainId)
  const list = main ? all.filter((c) => c.parentId === main.id) : mains

  const move = async (c: Category, dir: number) => {
    const sib = list
    const i = sib.findIndex((x) => x.id === c.id)
    const j = i + dir
    if (j < 0 || j >= sib.length) return
    await db.transaction('rw', db.categories, async () => {
      const arr = [...sib]
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
      for (let k = 0; k < arr.length; k++) await db.categories.update(arr[k].id!, { order: k })
    })
  }

  return (
    <>
      <TopBar left={main ? <button className="icon-btn" onClick={() => setMainId(null)}>‹</button> : <BackBtn />} title={main ? main.name : '類別'}
        right={<button className="icon-btn" aria-label="新增類別" onClick={() => setEdit(main ? { type, parentId: main.id, color: main.color, icon: main.icon } : { type, parentId: 0 })}>＋</button>} />
      <div className="page">
        {!main && <div style={{ marginBottom: 12 }}><Seg value={type} options={TYPES} onChange={(t) => setType(t)} /></div>}
        <div className="list">
          {list.length === 0 && <div className="empty">沒有類別，按右上角＋新增</div>}
          {list.map((c, i) => {
            const nSub = all.filter((x) => x.parentId === c.id).length
            return (
              <div key={c.id} className="row" style={{ opacity: c.hidden ? 0.45 : 1 }}>
                <button style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0, textAlign: 'left' }} onClick={() => (main ? setEdit(c) : setMainId(c.id!))}>
                  <Ico icon={c.icon} color={c.color} />
                  <div className="main"><div className="title">{c.name}</div>{!main && <div className="subt">{nSub} 個子類別</div>}</div>
                </button>
                <button className="c-sub" disabled={i === 0} onClick={() => move(c, -1)} aria-label="上移">▲</button>
                <button className="c-sub" disabled={i === list.length - 1} onClick={() => move(c, 1)} aria-label="下移">▼</button>
                {!main && <button className="c-sub" onClick={() => setEdit(c)} aria-label="編輯">✎</button>}
              </div>
            )
          })}
        </div>
      </div>
      {edit && <CatEditor c={edit} count={list.length} onClose={() => setEdit(null)} />}
    </>
  )
}

function CatEditor({ c, count, onClose }: { c: Partial<Category>; count: number; onClose: () => void }) {
  const toast = useToast()
  const [f, setF] = useState<Partial<Category>>({ name: '', icon: '🏷️', color: COLORS[count % COLORS.length], order: count, ...c })
  const save = async () => {
    if (!f.name?.trim()) return toast('請輸入名稱')
    await db.categories.put({ ...(f as Category), name: f.name.trim() })
    onClose()
  }
  const remove = async () => {
    const ids = [f.id!, ...(await db.categories.where('parentId').equals(f.id!).primaryKeys())] as number[]
    const used = await db.transactions.where('categoryId').anyOf(ids).count()
    if (used) {
      if (!confirm(`有 ${used} 筆紀錄使用這個類別，無法刪除。要改成隱藏嗎？`)) return
      await db.categories.update(f.id!, { hidden: true })
    } else {
      if (!confirm('確定刪除這個類別（含子類別）？')) return
      await db.categories.bulkDelete(ids)
    }
    onClose()
  }
  return (
    <Sheet title={f.id ? '編輯類別' : f.parentId ? '新增子類別' : '新增主類別'} onClose={onClose} right={<button className="c-acc" onClick={save}>儲存</button>}>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}><Ico icon={f.icon ?? ''} color={f.color ?? '#ccc'} size="lg" /></div>
      <div className="hscroll">{COLORS.map((col) => <button key={col} className="pill" onClick={() => setF({ ...f, color: col })} style={{ background: col, outline: f.color === col ? '3px solid var(--accent)' : 'none', width: 32, height: 32 }} />)}</div>
      <div className="fields">
        <div className="field"><label>名稱</label><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div className="field"><label>圖示</label><input value={f.icon} placeholder="輸入一個 emoji" onChange={(e) => setF({ ...f, icon: e.target.value })} /></div>
        {f.id && <div className="field"><label>隱藏</label><input type="checkbox" style={{ flex: 'none' }} checked={!!f.hidden} onChange={(e) => setF({ ...f, hidden: e.target.checked })} /></div>}
      </div>
      <button className="btn" onClick={save}>儲存</button>
      {f.id && <button className="btn danger" style={{ marginTop: 8 }} onClick={remove}>刪除類別</button>}
    </Sheet>
  )
}
