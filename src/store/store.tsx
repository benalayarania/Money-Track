import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { loadVault, saveVault } from '../domain/files'
import type { Vault } from '../domain/model'

export interface Toast { id: number; text: string; undo?: () => void }
type Theme = 'light' | 'dark'

interface Store {
  vault: Vault
  /** Replaces the data, with a message that offers to undo. */
  change: (next: Vault, message: string) => void
  notify: (text: string) => void
  toasts: Toast[]
  dismiss: (id: number) => void
  theme: Theme
  toggleTheme: () => void
}

const Context = createContext<Store | null>(null)
export function useStore(): Store {
  const store = useContext(Context)
  if (!store) throw new Error('useStore must be used inside StoreProvider')
  return store
}
export const newId = () => crypto.randomUUID?.() ?? `${Date.now()}_${Math.random().toString(36).slice(2)}`

const THEME_KEY = 'vault_theme'
function firstTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch { /* storage blocked */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [vault, setVault] = useState(loadVault)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [theme, setTheme] = useState(firstTheme)
  const nextId = useRef(0)
  const warned = useRef(false)

  const push = useCallback((text: string, undo?: () => void) => {
    const id = ++nextId.current
    setToasts((all) => [...all.slice(-2), { id, text, undo }])
  }, [])

  useEffect(() => {
    if (saveVault(vault) || warned.current) return
    warned.current = true
    push('This browser refused to save. Export a backup before closing the page.')
  }, [vault, push])

  // Keeps two open tabs in step instead of letting one overwrite the other.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key?.startsWith('vault_data')) setVault(loadVault()) }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  const store = useMemo<Store>(() => ({
    vault,
    change: (next, message) => {
      setVault(next)
      push(message, () => setVault(vault))
    },
    notify: push,
    toasts,
    dismiss: (id) => setToasts((all) => all.filter((t) => t.id !== id)),
    theme,
    toggleTheme: () => {
      const next = theme === 'dark' ? 'light' : 'dark'
      setTheme(next)
      try { localStorage.setItem(THEME_KEY, next) } catch { /* storage blocked */ }
    },
  }), [vault, toasts, theme, push])

  return <Context.Provider value={store}>{children}</Context.Provider>
}
