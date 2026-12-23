import { createRoot } from 'react-dom/client'
import { lazy, Suspense, useState, useEffect } from 'react'
import {
  LayoutDashboard,
  Swords,
  Bot,
  BookOpen,
  BrainCircuit,
  Puzzle,
  Flag,
  CalendarDays,
  LibraryBig,
  ScanSearch,
  ChartNoAxesCombined,
  FolderClosed,
  Settings,
  Flame,
  Sun,
  Moon,
  Menu,
  X,
  ChevronDown,
  PanelLeft,
} from 'lucide-react'
import '@fontsource-variable/inter/index.css'
import '@fontsource-variable/manrope/index.css'
import '@lichess-org/chessground/assets/chessground.base.css'
import '@lichess-org/chessground/assets/chessground.cburnett.css'
import './style.css'
import { useApp, edit, go, init, set } from './store'
import { pages, streak, download, plan, day } from './core'
import { Home } from './Home'
const Play = lazy(() => import('./Play')),
  Learn = lazy(() => import('./Learn')),
  Tactics = lazy(() => import('./Tactics')),
  Review = lazy(() => import('./Review')),
  Analytics = lazy(() => import('./Analytics')),
  Preferences = lazy(() => import('./Preferences'))
const icons = [
  LayoutDashboard,
  Swords,
  Bot,
  BookOpen,
  BrainCircuit,
  Puzzle,
  Flag,
  CalendarDays,
  LibraryBig,
  ScanSearch,
  ChartNoAxesCombined,
  FolderClosed,
  Settings,
]
const sections: Record<number, string> = { 3: 'Training', 9: 'Insights' }
function App() {
  const { page, args, p, ready, error, saving, notice, issue } = useApp(),
    [open, show] = useState(false),
    [collapsed, collapse] = useState(false)
  const light = p.settings.theme === 'Light'
  useEffect(() => {
    show(false)
  }, [page, args])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)
      )
        return
      if (e.key === 'Escape') {
        show(false)
        ;(document.querySelector('[aria-label="Close"]') as HTMLElement)?.click()
        return
      }
      if (document.querySelector('[role=dialog]')) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        ;(
          document.querySelector(
            '[title="' + (e.key === 'ArrowLeft' ? 'Previous' : 'Next') + '"]',
          ) as HTMLElement
        )?.click()
        return
      }
      const route = ({ d: 0, p: 1, c: 2, t: 5, a: 9, ',': 12 } as any)[e.key]
      if (route != null) go(route)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const today = p.plans[day()] && page !== 0 && page !== 7 ? plan(p) : []
  const Page = [
    Home,
    Play,
    Review,
    Learn,
    Learn,
    Tactics,
    Learn,
    Home,
    Learn,
    Review,
    Analytics,
    Review,
    Preferences,
  ][page]
  return (
    <div
      className={
        'shell ' + (light ? 'light ' : '') + (open ? 'open ' : '') + (collapsed ? 'collapsed' : '')
      }
    >
      {open && <div className="shade" onClick={() => show(false)} />}
      <aside>
        <button className="logo" onClick={() => go(0)}>
          <img src="/mark.svg" alt="" />
          <span>
            Grandmaster <b>AI</b>
          </span>
        </button>
        <nav>
          {pages.slice(0, -1).map((n, i) => {
            const Icon = icons[i]
            return (
              <div key={n}>
                {sections[i] && <h4>{sections[i]}</h4>}
                <button className={'navitem ' + (i === page ? 'selected' : '')} onClick={() => go(i)}>
                  <Icon />
                  {n}
                </button>
              </div>
            )
          })}
        </nav>
        <div className="foot">
          <button className={'navitem ' + (page === 12 ? 'selected' : '')} onClick={() => go(12)}>
            <Settings />
            Settings
          </button>
          <span>
            <i />
            {saving ? 'Saving…' : error ? 'Save error' : 'Local mode'}
          </span>
        </div>
      </aside>
      <main>
        <header>
          <div className="flex items-center gap-4">
            <button className="mobile" onClick={() => show(!open)} aria-label="Menu">
              <Menu />
            </button>
            <button className="desktop" onClick={() => collapse(!collapsed)} aria-label="Toggle sidebar">
              <PanelLeft size={19} />
            </button>
            <h2>{pages[page]}</h2>
          </div>
          <div className="tools">
            <button className="streak" onClick={() => go(7)}>
              <Flame size={18} />
              {streak(p)} day streak
            </button>
            <button
              aria-label="Toggle theme"
              onClick={() =>
                edit((x) => {
                  x.settings.theme = light ? 'Dark' : 'Light'
                })
              }
            >
              {light ? <Moon /> : <Sun />}
            </button>
            <button onClick={() => go(12)} aria-label="Profile settings">
              <span className="avatar">{p.settings.name[0]?.toUpperCase() || 'P'}</span>
              <b>{p.settings.name}</b>
              <ChevronDown size={15} />
            </button>
          </div>
        </header>
        <div className="content">
          {(error || issue) && (
            <div className="alert">
              {error || issue}{' '}
              <button onClick={() => download('backup.json', JSON.stringify(p))}>Export backup</button>
            </div>
          )}
          {today.length > 0 && (
            <div className="row small mb-4">
              <span>
                Today’s plan · {today.filter((t) => t.done).length} of {today.length} complete
              </span>
              <button className="link" onClick={() => go(7)}>
                Back to plan
              </button>
            </div>
          )}
          {ready ? (
            <Suspense fallback={<p>Opening…</p>}>
              <Page key={page + '-' + JSON.stringify(args)} />
            </Suspense>
          ) : (
            <p>Loading local profile…</p>
          )}
        </div>
      </main>
      {notice && (
        <button role="status" className="toast" onClick={() => set({ notice: '' })}>
          {notice}
          <X size={16} />
        </button>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
init()
