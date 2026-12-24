import { Link } from 'react-router-dom'
import { Ico, TopBar } from '../components/ui'

const ITEMS: [string, string, string, string, string][] = [
  ['/projects', '📁', '#C9A7E8', '專案', '把旅行、年度等花費放在一起看'],
  ['/categories', '🏷️', '#F6C667', '類別', '管理主類別與子類別'],
  ['/search', '🔍', '#8FB8F2', '搜尋', '找出任何一筆紀錄'],
  ['/import', '📥', '#9AD0A6', '從 MOZE 匯入', '匯入 MOZE 匯出的 CSV'],
  ['/backup', '💾', '#F4A77A', '備份與還原', '匯出或還原全部資料'],
]

export default function More() {
  return (
    <>
      <TopBar title="更多" />
      <div className="page">
        <div className="list">
          {ITEMS.map(([to, icon, color, title, sub]) => (
            <Link key={to} to={to} className="row">
              <Ico icon={icon} color={color} />
              <div className="main"><div className="title">{title}</div><div className="subt">{sub}</div></div>
              <span className="c-sub">›</span>
            </Link>
          ))}
        </div>
        <div className="card muted">
          資料只存在這支手機的瀏覽器裡，不會上傳到任何地方。請定期到「備份與還原」匯出備份。<br /><br />
          安裝到主畫面：iPhone 用 Safari 開啟，按「分享」→「加入主畫面」。
        </div>
      </div>
    </>
  )
}
