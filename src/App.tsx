import { ChartColumn, Gauge, LayoutGrid, ListOrdered, Moon, Plus, Settings2, Sun } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { usePath } from './lib/router'
import { Budgets } from './pages/Budgets'
import { Overview } from './pages/Overview'
import { Settings } from './pages/Settings'
import { Statistics } from './pages/Statistics'
import { TransactionForm } from './pages/TransactionForm'
import { Transactions } from './pages/Transactions'
import { StoreProvider, useStore } from './store/store'
import { Empty, Toasts } from './ui/kit'

const PAGES = [
  { path: '/', label: 'Overview', icon: LayoutGrid, Page: Overview },
  { path: '/transactions', label: 'Transactions', icon: ListOrdered, Page: Transactions },
  { path: '/statistics', label: 'Statistics', icon: ChartColumn, Page: Statistics },
  { path: '/budgets', label: 'Budgets', icon: Gauge, Page: Budgets },
  { path: '/settings', label: 'Settings', icon: Settings2, Page: Settings },
]

function Shell() {
  const path = usePath()
  const { theme, toggleTheme } = useStore()
  const [adding, setAdding] = useState(false)
  const main = useRef<HTMLElement>(null)
  const first = useRef(true)
  const page = PAGES.find((p) => p.path === path)

  useEffect(() => {
    document.title = `${page?.label ?? 'Page not found'} | Vault`
    if (first.current) { first.current = false; return }
    main.current?.focus()
    window.scrollTo(0, 0)
  }, [page])

  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus() }}>Skip to content</a>
      <header className="top">
        <a className="logo" href="#/">Vault</a>
        <nav aria-label="Main">
          {PAGES.map(({ path: to, label, icon: Icon }) => <a key={to} href={`#${to}`} aria-current={to === path ? 'page' : undefined}><Icon aria-hidden /><span>{label}</span></a>)}
        </nav>
        <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}>{theme === 'dark' ? <Sun aria-hidden /> : <Moon aria-hidden />}</button>
        <button type="button" className="btn primary add" onClick={() => setAdding(true)}><Plus aria-hidden />Add</button>
      </header>
      <main ref={main} id="main" tabIndex={-1}>
        {page ? <page.Page /> : <><h1>Page not found</h1><section className="panel"><Empty title="This address does not exist."><a className="btn" href="#/">Go to the overview</a></Empty></section></>}
        <footer>Your data stays in this browser. Vault does not connect to banks and is not financial advice.</footer>
      </main>
      <Toasts />
      {adding && <TransactionForm onClose={() => setAdding(false)} />}
    </>
  )
}

export default function App() {
  return <StoreProvider><Shell /></StoreProvider>
}
