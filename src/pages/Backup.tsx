import { useLiveQuery } from 'dexie-react-hooks'
import { BackBtn, TopBar, useToast } from '../components/ui'
import { db } from '../db'
import { toLocalIso } from '../lib/date'

function download(name: string, data: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const stamp = () => toLocalIso(new Date()).replace(/[-:]/g, '').replace('T', '_')

export default function Backup() {
  const toast = useToast()
  const n = useLiveQuery(() => db.transactions.count(), [])

  const exportJson = async () => {
    const data = { app: 'ledger', version: 1, exportedAt: new Date().toISOString(),
      accounts: await db.accounts.toArray(), categories: await db.categories.toArray(), projects: await db.projects.toArray(),
      transactions: await db.transactions.toArray(), settings: await db.settings.toArray() }
    download(`ledger_backup_${stamp()}.json`, JSON.stringify(data), 'application/json')
  }

  const exportCsv = async () => {
    const [accs, cats, projs, txs] = await Promise.all([db.accounts.toArray(), db.categories.toArray(), db.projects.toArray(), db.transactions.orderBy('date').toArray()])
    const A = new Map(accs.map((a) => [a.id, a.name]))
    const C = new Map(cats.map((c) => [c.id, c]))
    const P = new Map(projs.map((p) => [p.id, p.name]))
    const q = (s: unknown) => `"${String(s ?? '').replace(/"/g, '""')}"`
    const lines = [['日期', '時間', '記錄類型', '帳戶', '幣種', '主類別', '子類別', '金額', '名稱', '商家', '專案', '標籤', '備註'].join(',')]
    for (const t of txs) {
      const c = C.get(t.categoryId)
      const m = c?.parentId ? C.get(c.parentId) : c
      lines.push([t.date.slice(0, 10).replace(/-/g, '/'), t.date.slice(11, 16), t.type, A.get(t.accountId), t.currency, m?.name, c?.parentId ? c.name : '', t.amount, t.name, t.merchant, P.get(t.projectId), t.tags.join(','), t.note].map(q).join(','))
    }
    download(`ledger_${stamp()}.csv`, '\uFEFF' + lines.join('\n'), 'text/csv')
  }

  const restore = async (f: File) => {
    try {
      const d = JSON.parse(await f.text())
      if (d.app !== 'ledger' || !Array.isArray(d.transactions)) throw new Error('不是這個 App 的備份檔')
      if (!confirm(`備份裡有 ${d.transactions.length} 筆紀錄。還原會取代目前所有資料，確定嗎？`)) return
      await db.transaction('rw', [db.accounts, db.categories, db.projects, db.transactions, db.settings], async () => {
        await Promise.all([db.accounts.clear(), db.categories.clear(), db.projects.clear(), db.transactions.clear(), db.settings.clear()])
        await db.accounts.bulkAdd(d.accounts)
        await db.categories.bulkAdd(d.categories)
        await db.projects.bulkAdd(d.projects)
        await db.transactions.bulkAdd(d.transactions)
        await db.settings.bulkAdd(d.settings ?? [])
      })
      toast('已還原')
    } catch (e) {
      toast(`還原失敗：${(e as Error).message}`)
    }
  }

  const wipe = async () => {
    if (!confirm('會永久刪除這支手機上的全部記帳資料，無法復原。確定嗎？')) return
    await db.delete()
    location.reload()
  }

  return (
    <>
      <TopBar left={<BackBtn />} title="備份與還原" />
      <div className="page">
        <div className="card muted">目前共有 {n ?? 0} 筆紀錄。資料只存在這支手機上，刪除 App 或清除 Safari 網站資料會一起不見，請定期備份到「檔案」或雲端硬碟。</div>
        <div className="list">
          <button className="row" onClick={exportJson}><div className="main"><div className="title">💾 匯出完整備份（JSON）</div><div className="subt">可以用來還原或搬到新手機</div></div></button>
          <button className="row" onClick={exportCsv}><div className="main"><div className="title">📄 匯出 CSV</div><div className="subt">用 Excel 或 Numbers 開啟</div></div></button>
          <label className="row"><div className="main"><div className="title">♻️ 從備份還原</div><div className="subt">選擇先前匯出的 JSON 檔</div></div>
            <input type="file" accept=".json,application/json" hidden onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} /></label>
        </div>
        <button className="btn danger" onClick={wipe}>清除全部資料</button>
      </div>
    </>
  )
}
