import { useEffect } from 'react'
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import { IconChart, IconHome, IconMore, IconPlus, IconWallet } from './components/icons'
import { EditorProvider, useEditor } from './components/TxEditor'
import { ToastProvider } from './components/ui'
import { seedIfEmpty } from './db'
import AccountDetail from './pages/AccountDetail'
import Accounts from './pages/Accounts'
import Backup from './pages/Backup'
import Categories from './pages/Categories'
import Import from './pages/Import'
import More from './pages/More'
import Overview from './pages/Overview'
import Projects, { ProjectDetail } from './pages/Projects'
import Reports from './pages/Reports'
import Search from './pages/Search'

function TabBar() {
  const open = useEditor()
  const cls = ({ isActive }: { isActive: boolean }) => (isActive ? 'active' : '')
  return (
    <nav className="tabbar">
      <NavLink to="/" end className={cls}><IconHome />概覽</NavLink>
      <NavLink to="/accounts" className={cls}><IconWallet />帳戶</NavLink>
      <button className="add" onClick={() => open()} aria-label="記一筆"><IconPlus /></button>
      <NavLink to="/reports" className={cls}><IconChart />報表</NavLink>
      <NavLink to="/more" className={cls}><IconMore />更多</NavLink>
    </nav>
  )
}

export default function App() {
  useEffect(() => {
    seedIfEmpty()
    navigator.storage?.persist?.()
  }, [])
  return (
    <HashRouter>
      <ToastProvider>
        <EditorProvider>
          <div className="app">
            <Routes>
              <Route path="/" element={<Overview />} />
              <Route path="/accounts" element={<Accounts />} />
              <Route path="/accounts/:id" element={<AccountDetail />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/more" element={<More />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/projects/:id" element={<ProjectDetail />} />
              <Route path="/categories" element={<Categories />} />
              <Route path="/search" element={<Search />} />
              <Route path="/import" element={<Import />} />
              <Route path="/backup" element={<Backup />} />
            </Routes>
          </div>
          <TabBar />
        </EditorProvider>
      </ToastProvider>
    </HashRouter>
  )
}
