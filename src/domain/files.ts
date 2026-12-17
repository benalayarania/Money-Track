/** Reading, writing, importing and exporting. Anything from outside is checked row by row. */

import { CURRENCIES, DEFAULT_CATEGORIES, FALLBACK, ICONS, MAX_AMOUNT, amountToText, emptyVault, isValidDate, toISO, type Category, type Currency, type IconName, type Kind, type Transaction, type Vault } from './model'

export const KEY = 'vault_data_v2'
export const OLD_KEY = 'vault_transactions'

type Raw = Record<string, unknown>
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const rows = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : [])
const isKind = (v: unknown): v is Kind => v === 'expense' || v === 'income'
const isAmount = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0 && (v as number) <= MAX_AMOUNT

export interface Parsed { vault: Vault; skipped: number }

/** Returns null when the data is not a vault at all. Unusable rows are skipped and counted. */
export function parseVault(raw: unknown): Parsed | null {
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as Raw).transactions)) return null
  const data = raw as Raw
  const categories = new Map<string, Category>()
  for (const c of rows(data.categories)) {
    const id = text(c.id, 60), name = text(c.name, 30)
    if (id && name && isKind(c.kind)) categories.set(id, { id, name, kind: c.kind, icon: ICONS.includes(c.icon as IconName) ? (c.icon as IconName) : 'other' })
  }
  if (!Array.isArray(data.categories)) for (const c of DEFAULT_CATEGORIES) categories.set(c.id, c)
  // The two "Other" categories must always exist.
  for (const kind of ['expense', 'income'] as const) {
    if (categories.get(FALLBACK[kind])?.kind !== kind) categories.set(FALLBACK[kind], DEFAULT_CATEGORIES.find((c) => c.id === FALLBACK[kind])!)
  }

  const seen = new Set<string>()
  const transactions: Transaction[] = []
  const source = data.transactions as unknown[]
  for (const t of rows(source)) {
    const id = text(t.id, 80), name = text(t.name, 80), date = text(t.date, 10)
    if (!id || seen.has(id) || !name || !isKind(t.kind) || !isAmount(t.amount) || !isValidDate(date)) continue
    seen.add(id)
    const category = text(t.category, 60)
    transactions.push({ id, name, date, kind: t.kind, amount: t.amount, note: text(t.note, 300), category: categories.get(category)?.kind === t.kind ? category : FALLBACK[t.kind] })
  }
  const budgets: Vault['budgets'] = {}
  for (const [id, limit] of Object.entries((data.budgets && typeof data.budgets === 'object' ? data.budgets : {}) as Raw)) {
    if (categories.get(id)?.kind === 'expense' && isAmount(limit)) budgets[id] = limit
  }
  const currency = CURRENCIES.includes(data.currency as Currency) ? (data.currency as Currency) : 'USD'
  return { vault: { transactions, categories: [...categories.values()], budgets, currency }, skipped: source.length - transactions.length }
}

/** Version 1 stored decimal amounts and full timestamps. */
export function fromVersion1(raw: unknown): Vault | null {
  if (!Array.isArray(raw)) return null
  const transactions = rows(raw).map((t) => {
    const when = new Date(String(t.date))
    return { id: `v1_${t.id}`, kind: t.type, name: t.name, amount: Math.round(Number(t.amount) * 100), category: t.category, date: Number.isNaN(when.getTime()) ? '' : toISO(when), note: '' }
  })
  return parseVault({ transactions })!.vault
}

export function loadVault(): Vault {
  const read = (key: string): unknown => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? 'null')
    } catch {
      return null // damaged or blocked
    }
  }
  return parseVault(read(KEY))?.vault ?? fromVersion1(read(OLD_KEY)) ?? emptyVault()
}

/** False when the browser refuses, for example when storage is full. */
export function saveVault(vault: Vault): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(vault))
    return true
  } catch {
    return false
  }
}

export const toBackup = (vault: Vault) => JSON.stringify({ app: 'vault', version: 2, ...vault }, null, 2)

/** Spreadsheets run cells that start with these characters, so they get a leading apostrophe. */
const cell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`
export function toCSV(vault: Vault): string {
  const names = new Map(vault.categories.map((c) => [c.id, c.name]))
  const lines = [...vault.transactions]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => [t.date, t.kind, cell(t.name), cell(names.get(t.category) ?? ''), `${t.kind === 'expense' ? '-' : ''}${amountToText(t.amount)}`, vault.currency, cell(t.note)].join(','))
  return ['Date,Type,Description,Category,Amount,Currency,Note', ...lines].join('\r\n')
}

/** Adds what is missing from an imported vault. Existing entries win. */
export function mergeVaults(current: Vault, added: Vault): Vault {
  const union = <T extends { id: string }>(a: T[], b: T[]) => [...a, ...b.filter((x) => !a.some((y) => y.id === x.id))]
  const categories = union(current.categories, added.categories)
  const kinds = new Map(categories.map((c) => [c.id, c.kind]))
  const transactions = union(current.transactions, added.transactions).map((t) => (kinds.get(t.category) === t.kind ? t : { ...t, category: FALLBACK[t.kind] }))
  const budgets = Object.fromEntries(Object.entries({ ...added.budgets, ...current.budgets }).filter(([id]) => kinds.get(id) === 'expense'))
  return { ...current, categories, transactions, budgets }
}

export function download(name: string, content: string, type: string) {
  // The mark tells Excel that the CSV is UTF-8.
  const url = URL.createObjectURL(new Blob([type === 'text/csv' ? '\ufeff' : '', content], { type }))
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
