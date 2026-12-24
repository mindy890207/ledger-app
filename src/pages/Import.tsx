import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BackBtn, TopBar, useToast } from '../components/ui'
import { commitPlan, type CommitResult } from '../import/commit'
import { autoMap, buildPlan, decodeBytes, FIELD_LABEL, parseCsv, REQUIRED, type FieldKey, type RawTable } from '../import/moze'
import { fmtMoney } from '../lib/money'
import { TX_TYPE_LABEL } from '../types'

export default function Import() {
  const toast = useToast()
  const nav = useNavigate()
  const [table, setTable] = useState<RawTable | null>(null)
  const [fileName, setFileName] = useState('')
  const [map, setMap] = useState<Partial<Record<FieldKey, number>>>({})
  const [replaceAll, setReplaceAll] = useState(true)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<CommitResult | null>(null)

  const onFile = async (f: File) => {
    const text = decodeBytes(await f.arrayBuffer())
    const t = parseCsv(text)
    if (!t.headers.length) return toast('讀不到內容，請確認是 CSV 檔')
    setTable(t)
    setFileName(f.name)
    setMap(autoMap(t.headers))
    setDone(null)
  }

  const missing = REQUIRED.filter((k) => map[k] === undefined)
  const plan = table && !missing.length ? buildPlan(table, map) : null
  const typeCount = new Map<string, number>()
  plan?.txs.forEach((t) => typeCount.set(t.type, (typeCount.get(t.type) ?? 0) + 1))
  const range = plan?.txs.length ? [plan.txs.reduce((a, t) => (t.date < a ? t.date : a), '9'), plan.txs.reduce((a, t) => (t.date > a ? t.date : a), '0')] : null

  const run = async () => {
    if (!plan) return
    if (replaceAll && !confirm('會先清空目前 App 裡所有的帳戶、類別、專案和紀錄，再匯入。確定嗎？')) return
    setBusy(true)
    try {
      setDone(await commitPlan(plan, { replaceAll }))
    } catch (e) {
      toast(`匯入失敗：${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <TopBar left={<BackBtn />} title="從 MOZE 匯入" />
      <div className="page">
        <div className="card muted">
          在 MOZE 的「設定 → 匯出資料」匯出 CSV，存到「檔案」App，再從這裡選取。帳戶、類別、專案會自動建立。
        </div>
        <label className="btn" style={{ marginBottom: 12 }}>
          選擇 CSV 檔
          <input type="file" accept=".csv,text/csv,text/plain" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        </label>

        {table && (
          <>
            <div className="section-title">{fileName} <span className="badge">{table.rows.length} 列</span></div>
            <div className="fields">
              {(Object.keys(FIELD_LABEL) as FieldKey[]).map((k) => (
                <div className="field" key={k}>
                  <label style={{ width: 90 }}>{FIELD_LABEL[k]}{REQUIRED.includes(k) && <span className="c-exp">*</span>}</label>
                  <select value={map[k] ?? -1} onChange={(e) => {
                    const v = Number(e.target.value)
                    const n = { ...map }
                    if (v < 0) delete n[k]
                    else n[k] = v
                    setMap(n)
                  }}>
                    <option value={-1}>（不匯入）</option>
                    {table.headers.map((h, i) => <option key={i} value={i}>{h || `第 ${i + 1} 欄`}</option>)}
                  </select>
                </div>
              ))}
            </div>
            {missing.length > 0 && <div className="card c-exp">請指定：{missing.map((k) => FIELD_LABEL[k]).join('、')}</div>}
          </>
        )}

        {plan && !done && (
          <>
            <div className="card">
              <h2>預覽</h2>
              <div className="kv"><span>紀錄</span><span>{plan.txs.length} 筆</span></div>
              {range && <div className="kv"><span>期間</span><span>{range[0].slice(0, 10)} – {range[1].slice(0, 10)}</span></div>}
              <div className="kv"><span>帳戶</span><span>{plan.accounts.size} 個</span></div>
              <div className="kv"><span>類別</span><span>{plan.categories.length} 組</span></div>
              <div className="kv"><span>專案</span><span>{plan.projects.length} 個</span></div>
              {[...typeCount].map(([t, n]) => <div className="kv" key={t}><span>{TX_TYPE_LABEL[t as keyof typeof TX_TYPE_LABEL]}</span><span>{n} 筆</span></div>)}
              <div className="kv"><span>配對成功的轉帳</span><span>{plan.transferPairs} 組</span></div>
            </div>
            {plan.warnings.map((w) => <div key={w} className="card" style={{ color: '#b7791f' }}>⚠️ {w}</div>)}
            <div className="card scroll-x">
              <table className="preview">
                <thead><tr><th>時間</th><th>類型</th><th>帳戶</th><th>類別</th><th>名稱</th><th>金額</th></tr></thead>
                <tbody>
                  {plan.txs.slice(0, 15).map((t) => (
                    <tr key={t.row}><td>{t.date.slice(0, 16).replace('T', ' ')}</td><td>{TX_TYPE_LABEL[t.type]}</td><td>{t.account}</td><td>{[t.mainCat, t.subCat].filter(Boolean).join(' / ')}</td><td>{t.name}</td>
                      <td className={t.amount < 0 ? 'c-exp' : 'c-inc'}>{fmtMoney(t.amount, t.currency)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="fields">
              <div className="field"><label style={{ width: 'auto', flex: 1 }}>匯入前清空 App 內現有資料</label>
                <input type="checkbox" style={{ flex: 'none' }} checked={replaceAll} onChange={(e) => setReplaceAll(e.target.checked)} /></div>
            </div>
            {!replaceAll && <div className="muted" style={{ margin: '-4px 4px 12px' }}>不清空時，已經匯入過的同一筆會自動略過。</div>}
            <button className="btn" disabled={busy} onClick={run}>{busy ? '匯入中…' : `匯入 ${plan.txs.length} 筆`}</button>
          </>
        )}

        {done && (
          <div className="card">
            <h2>✅ 匯入完成</h2>
            <div className="kv"><span>新增紀錄</span><span>{done.added} 筆</span></div>
            {done.skipped > 0 && <div className="kv"><span>略過重複</span><span>{done.skipped} 筆</span></div>}
            <div className="kv"><span>新帳戶</span><span>{done.newAccounts}</span></div>
            <div className="kv"><span>新類別</span><span>{done.newCategories}</span></div>
            <div className="kv"><span>新專案</span><span>{done.newProjects}</span></div>
            <p className="muted">匯入的帳戶都放在「匯入帳戶」分組，可以到帳戶頁逐一改分組、圖示和信用卡設定。如果某個帳戶的餘額和 MOZE 不一樣，通常是 MOZE 裡有設定初始餘額，可在帳戶設定補上。</p>
            <button className="btn" onClick={() => nav('/accounts')}>去看帳戶</button>
          </div>
        )}
      </div>
    </>
  )
}
