/** Data types and money rules. Amounts are whole cents, so sums are always exact. */

export type Kind = 'expense' | 'income'

export interface Transaction {
  id: string
  kind: Kind
  name: string
  /** Cents, always positive. */
  amount: number
  category: string
  /** YYYY-MM-DD */
  date: string
  note: string
}
export interface Category {
  id: string
  kind: Kind
  name: string
  icon: IconName
}
export interface Vault {
  transactions: Transaction[]
  categories: Category[]
  /** Monthly limit in cents, by category id. */
  budgets: Record<string, number>
  currency: Currency
}

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'TND', 'CAD', 'CHF'] as const
export type Currency = (typeof CURRENCIES)[number]

export const ICONS = ['food', 'transport', 'home', 'shopping', 'bills', 'health', 'fun', 'salary', 'work', 'gift', 'study', 'travel', 'pet', 'phone', 'sport', 'other'] as const
export type IconName = (typeof ICONS)[number]

const category = (id: string, kind: Kind, name: string, icon: IconName): Category => ({ id, kind, name, icon })
/** Ids match version 1, so older data keeps its categories. "other" and "other_in" cannot be deleted. */
export const DEFAULT_CATEGORIES: Category[] = [
  category('food', 'expense', 'Food', 'food'),
  category('transport', 'expense', 'Transport', 'transport'),
  category('housing', 'expense', 'Housing', 'home'),
  category('shopping', 'expense', 'Shopping', 'shopping'),
  category('bills', 'expense', 'Bills', 'bills'),
  category('health', 'expense', 'Health', 'health'),
  category('entertain', 'expense', 'Fun', 'fun'),
  category('other', 'expense', 'Other', 'other'),
  category('salary', 'income', 'Salary', 'salary'),
  category('freelance', 'income', 'Freelance', 'work'),
  category('gift', 'income', 'Gift', 'gift'),
  category('other_in', 'income', 'Other', 'other'),
]
export const FALLBACK: Record<Kind, string> = { expense: 'other', income: 'other_in' }
export const emptyVault = (): Vault => ({ transactions: [], categories: DEFAULT_CATEGORIES, budgets: {}, currency: 'USD' })

/** Largest amount accepted: one billion. */
export const MAX_AMOUNT = 1e11

/**
 * "1,234.5", "1 234,50" or "12" to cents. Returns null when it is not a usable amount.
 * A separator followed by exactly three digits groups thousands; otherwise it marks the decimals.
 */
export function parseAmount(text: string): number | null {
  const clean = text.replace(/[\s\u00a0\u202f']/g, '')
  const m = /^([1-9]\d{0,2}([.,])\d{3}(?:\2\d{3})*|\d*)(?:([.,])(\d{0,2}))?$/.exec(clean)
  if (!m || (m[2] && m[2] === m[3])) return null
  const cents = Number(m[1].replace(/[.,]/g, '') || 0) * 100 + Number((m[4] ?? '').padEnd(2, '0'))
  return cents > 0 && cents <= MAX_AMOUNT ? cents : null
}

/** Cents to text for an input field. */
export const amountToText = (cents: number) => (cents / 100).toFixed(2)

const formats = new Map<string, Intl.NumberFormat>()
export function formatMoney(cents: number, currency: Currency, compact = false): string {
  const key = currency + compact
  if (!formats.has(key)) {
    formats.set(key, new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'narrowSymbol', ...(compact ? { notation: 'compact', maximumFractionDigits: 1 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }))
  }
  return formats.get(key)!.format(cents / 100)
}

/* ----------------------------------------------------------------- dates */
const pad = (n: number) => String(n).padStart(2, '0')
export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => toISO(new Date())
const toDate = (iso: string) => {
  const [y, m, d = 1] = iso.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}
export const isValidDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && toISO(toDate(v)) === v
export const daysInMonth = (month: string) => new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate()

/** A period is a year ("2026") or a month ("2026-12"): every date inside starts with it. */
export function shiftPeriod(period: string, by: number): string {
  if (period.length === 4) return String(Number(period) + by)
  const d = toDate(`${period}-01`)
  return toISO(new Date(d.getFullYear(), d.getMonth() + by, 1)).slice(0, 7)
}
const monthYear = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' })
const shortMonth = new Intl.DateTimeFormat('en', { month: 'short' })
const dayFormat = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' })
export const periodLabel = (p: string) => (p.length === 4 ? p : monthYear.format(toDate(`${p}-01`)))
export const monthLabel = (month: string) => shortMonth.format(toDate(`${month}-01`))
export const formatDate = (iso: string) => dayFormat.format(toDate(iso))

/* ------------------------------------------------------------ statistics */
export interface Totals { income: number; expense: number; net: number }

export function totals(list: Transaction[], period = ''): Totals {
  let income = 0, expense = 0
  for (const t of list) {
    if (!t.date.startsWith(period)) continue
    if (t.kind === 'income') income += t.amount
    else expense += t.amount
  }
  return { income, expense, net: income - expense }
}

/** Share of income that was not spent, or null without income. */
export const savingsRate = (t: Totals) => (t.income > 0 ? t.net / t.income : null)

/** Percentage change, or null when there is nothing to compare with. */
export const change = (now: number, before: number) => (before > 0 ? (now - before) / before : null)

export interface Share { category: string; total: number; share: number }
export function byCategory(list: Transaction[], kind: Kind, period: string): Share[] {
  const sums = new Map<string, number>()
  for (const t of list) if (t.kind === kind && t.date.startsWith(period)) sums.set(t.category, (sums.get(t.category) ?? 0) + t.amount)
  const all = [...sums.values()].reduce((a, b) => a + b, 0)
  return [...sums].map(([category, total]) => ({ category, total, share: total / all })).sort((a, b) => b.total - a.total)
}

export interface Point { label: string; title: string; income: number; expense: number }
/** The last `count` months, oldest first. */
export function monthSeries(list: Transaction[], lastMonth: string, count: number): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const month = shiftPeriod(lastMonth, i - count + 1)
    const { income, expense } = totals(list, month)
    return { label: monthLabel(month), title: periodLabel(month), income, expense }
  })
}
/** Every day of a month. */
export function daySeries(list: Transaction[], month: string): Point[] {
  return Array.from({ length: daysInMonth(month) }, (_, i) => {
    const day = `${month}-${pad(i + 1)}`
    const { income, expense } = totals(list, day)
    return { label: String(i + 1), title: formatDate(day), income, expense }
  })
}

/* --------------------------------------------------------------- budgets */
export interface BudgetState { category: string; limit: number; spent: number; left: number; ratio: number; state: 'ok' | 'near' | 'over' }
export function budgetStates(vault: Vault, month: string): BudgetState[] {
  const spent = new Map(byCategory(vault.transactions, 'expense', month).map((s) => [s.category, s.total]))
  return Object.entries(vault.budgets)
    .map(([category, limit]) => {
      const used = spent.get(category) ?? 0
      const ratio = used / limit
      return { category, limit, spent: used, left: limit - used, ratio, state: ratio > 1 ? 'over' : ratio >= 0.8 ? 'near' : 'ok' } as BudgetState
    })
    .sort((a, b) => b.ratio - a.ratio)
}

/* ------------------------------------------------------------ categories */
/** Deleting a category moves its transactions to "Other" and drops its budget. */
export function withoutCategory(vault: Vault, id: string): Vault {
  const found = vault.categories.find((c) => c.id === id)
  if (!found || id === FALLBACK[found.kind]) return vault
  const { [id]: _removed, ...budgets } = vault.budgets
  return {
    ...vault, budgets,
    categories: vault.categories.filter((c) => c.id !== id),
    transactions: vault.transactions.map((t) => (t.category === id ? { ...t, category: FALLBACK[t.kind] } : t)),
  }
}

/* ------------------------------------------------------------ validation */
export interface TransactionInput { kind: Kind; name: string; amount: string; category: string; date: string; note: string }
export function validateTransaction(v: TransactionInput): Partial<Record<keyof TransactionInput, string>> {
  const e: Partial<Record<keyof TransactionInput, string>> = {}
  if (parseAmount(v.amount) === null) e.amount = 'Enter an amount above 0, with up to two decimals, such as 24.50.'
  if (!v.name.trim()) e.name = 'Add a short description, such as Groceries.'
  if (!isValidDate(v.date)) e.date = 'Choose a valid date.'
  return e
}

/* ---------------------------------------------------------------- search */
export interface Filter { query: string; kind: Kind | 'all'; category: string; period: string }
export const NO_FILTER: Filter = { query: '', kind: 'all', category: 'all', period: '' }
const normalize = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Matching transactions, newest first. The search covers description, note, category and amount. */
export function filterTransactions(vault: Vault, f: Filter): Transaction[] {
  const names = new Map(vault.categories.map((c) => [c.id, c.name]))
  const words = normalize(f.query).split(/\s+/).filter(Boolean)
  return vault.transactions
    .filter((t) => {
      if (f.kind !== 'all' && t.kind !== f.kind) return false
      if (f.category !== 'all' && t.category !== f.category) return false
      if (!t.date.startsWith(f.period)) return false
      const text = normalize(`${t.name} ${t.note} ${names.get(t.category) ?? ''} ${amountToText(t.amount)}`)
      return words.every((w) => text.includes(w))
    })
    .sort((a, b) => b.date.localeCompare(a.date))
}
