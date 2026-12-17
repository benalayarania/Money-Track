import { beforeEach, describe, expect, it, vi } from 'vitest'
import { KEY, OLD_KEY, fromVersion1, loadVault, mergeVaults, parseVault, saveVault, toBackup, toCSV } from '../src/domain/files'
import {
  DEFAULT_CATEGORIES, NO_FILTER, budgetStates, byCategory, change, daySeries, emptyVault, filterTransactions, formatMoney, isValidDate, monthSeries,
  parseAmount, savingsRate, shiftPeriod, totals, validateTransaction, withoutCategory, type Transaction, type Vault,
} from '../src/domain/model'
import { sampleVault } from '../src/domain/sample'

const tx = (patch: Partial<Transaction> = {}): Transaction => ({ id: Math.random().toString(), kind: 'expense', name: 'Lunch', amount: 1000, category: 'food', date: '2026-12-10', note: '', ...patch })
const vault = (transactions: Transaction[], patch: Partial<Vault> = {}): Vault => ({ ...emptyVault(), transactions, ...patch })

describe('amounts', () => {
  it.each([
    ['12', 1200], ['12.5', 1250], ['12,50', 1250], ['0.01', 1], ['.5', 50], ['1,234.56', 123456], ['1 234,56', 123456], ['1.234,56', 123456], ['1,234', 123400], ['1,234,567', 123456700], ['12.', 1200], ['1234567.8', 123456780],
  ])('reads %s', (text, cents) => expect(parseAmount(text)).toBe(cents))
  it.each(['', '.', '0', '0,00', '-5', 'abc', '1.2.3', '1,23,456', '1,234,56', '12.345.6', '1e5', '0.001', '99999999999', '$5'])('refuses "%s"', (text) => expect(parseAmount(text)).toBeNull())
  it('adds without rounding errors', () => {
    expect(totals([tx({ amount: parseAmount('0.1')! }), tx({ amount: parseAmount('0.2')! })]).expense).toBe(30)
  })
  it('shows the chosen currency', () => {
    expect(formatMoney(123456, 'USD')).toBe('$1,234.56')
    expect(formatMoney(-50, 'EUR')).toBe('-€0.50')
  })
})

describe('periods', () => {
  it('moves across years', () => {
    expect(shiftPeriod('2026-12', 1)).toBe('2027-01')
    expect(shiftPeriod('2026-01', -1)).toBe('2025-12')
    expect(shiftPeriod('2026', -1)).toBe('2025')
  })
  it('knows real dates', () => {
    expect(isValidDate('2028-02-29')).toBe(true)
    expect(isValidDate('2026-02-29')).toBe(false)
  })
  it('builds month and day series', () => {
    const list = [tx({ date: '2025-12-31', amount: 5 }), tx({ date: '2026-01-01', amount: 7 }), tx({ date: '2026-02-28', amount: 9, kind: 'income' })]
    expect(monthSeries(list, '2026-02', 3).map((p) => [p.label, p.income, p.expense])).toEqual([['Dec', 0, 5], ['Jan', 0, 7], ['Feb', 9, 0]])
    expect(daySeries(list, '2026-02')).toHaveLength(28)
    expect(daySeries(list, '2026-02')[27].income).toBe(9)
  })
})

describe('statistics', () => {
  const list = [tx({ amount: 3000 }), tx({ amount: 1000, category: 'bills' }), tx({ kind: 'income', category: 'salary', amount: 10000 }), tx({ date: '2026-11-01', amount: 999 })]
  it('totals one month', () => expect(totals(list, '2026-12')).toEqual({ income: 10000, expense: 4000, net: 6000 }))
  it('splits by category, largest first', () => expect(byCategory(list, 'expense', '2026-12')).toEqual([{ category: 'food', total: 3000, share: 0.75 }, { category: 'bills', total: 1000, share: 0.25 }]))
  it('does not invent percentages', () => {
    expect(savingsRate({ income: 0, expense: 5, net: -5 })).toBeNull()
    expect(change(5, 0)).toBeNull()
    expect(change(150, 100)).toBe(0.5)
  })
})

describe('budgets', () => {
  it('counts the current month only and orders by use', () => {
    const v = vault([tx({ amount: 7900 }), tx({ category: 'bills', amount: 8000 }), tx({ category: 'transport', amount: 10001 }), tx({ date: '2026-11-30', amount: 50000 }), tx({ kind: 'income', category: 'salary' })], { budgets: { food: 10000, bills: 10000, transport: 10000 } })
    expect(budgetStates(v, '2026-12').map((b) => [b.category, b.state, b.left])).toEqual([['transport', 'over', -1], ['bills', 'near', 2000], ['food', 'ok', 2100]])
  })
  it('is not over when exactly used', () => expect(budgetStates(vault([tx({ amount: 100 })], { budgets: { food: 100 } }), '2026-12')[0].state).toBe('near'))
})

describe('categories', () => {
  it('moves transactions to Other and drops the budget', () => {
    const v = withoutCategory(vault([tx()], { budgets: { food: 5, bills: 6 } }), 'food')
    expect(v.transactions[0].category).toBe('other')
    expect(v.budgets).toEqual({ bills: 6 })
    expect(v.categories.some((c) => c.id === 'food')).toBe(false)
  })
  it('keeps the two Other categories', () => {
    const v = vault([])
    expect(withoutCategory(v, 'other')).toBe(v)
    expect(withoutCategory(v, 'other_in')).toBe(v)
  })
})

describe('filters', () => {
  const v = vault([tx({ id: '1', name: 'Café crème', date: '2026-12-01' }), tx({ id: '2', name: 'Bus', category: 'transport', amount: 2450, note: 'airport', date: '2026-12-05' }), tx({ id: '3', kind: 'income', name: 'Pay', category: 'salary', date: '2026-11-30' })])
  const ids = (f: object) => filterTransactions(v, { ...NO_FILTER, ...f }).map((t) => t.id)
  it('shows newest first', () => expect(ids({})).toEqual(['2', '1', '3']))
  it('searches text, category, note and amount, ignoring accents', () => {
    expect(ids({ query: 'cafe' })).toEqual(['1'])
    expect(ids({ query: 'TRANSPORT airport' })).toEqual(['2'])
    expect(ids({ query: '24.50' })).toEqual(['2'])
    expect(ids({ query: 'bus cafe' })).toEqual([])
  })
  it('combines filters', () => {
    expect(ids({ kind: 'income' })).toEqual(['3'])
    expect(ids({ period: '2026-12', category: 'food' })).toEqual(['1'])
  })
})

it('explains what is wrong in a form', () => {
  const ok = { kind: 'expense' as const, name: 'A', amount: '1', category: 'food', date: '2026-12-01', note: '' }
  expect(validateTransaction(ok)).toEqual({})
  expect(Object.keys(validateTransaction({ ...ok, name: ' ', amount: 'x', date: '' }))).toEqual(['amount', 'name', 'date'])
})

describe('files', () => {
  beforeEach(() => localStorage.clear())
  it('restores a backup exactly', () => {
    const v = sampleVault('2026-12-17')
    expect(parseVault(JSON.parse(toBackup(v)))).toEqual({ vault: v, skipped: 0 })
  })
  it('refuses other files', () => {
    for (const bad of [null, 3, 'x', [], {}, { transactions: {} }]) expect(parseVault(bad)).toBeNull()
  })
  it('skips damaged rows and repairs categories', () => {
    const { vault: v, skipped } = parseVault({
      transactions: [tx({ id: 'a' }), tx({ id: 'a' }), tx({ id: 'b', amount: -5 }), tx({ id: 'c', amount: 1.5 }), tx({ id: 'd', date: 'x' }), null, tx({ id: 'e', category: 'salary' }), tx({ id: 'f', category: 'gone' })],
      budgets: { food: 10, salary: 10, bills: 'x' }, currency: 'XXX',
    })!
    expect(skipped).toBe(5)
    expect(v.transactions.map((t) => [t.id, t.category])).toEqual([['a', 'food'], ['e', 'other'], ['f', 'other']])
    expect(v.budgets).toEqual({ food: 10 })
    expect(v.currency).toBe('USD')
  })
  it('always has both Other categories, and keeps deleted ones deleted', () => {
    const { vault: v } = parseVault({ transactions: [], categories: [{ id: 'x', kind: 'expense', name: 'Mine', icon: 'nope' }] })!
    expect(v.categories.map((c) => c.id).sort()).toEqual(['other', 'other_in', 'x'])
    expect(v.categories.find((c) => c.id === 'x')!.icon).toBe('other')
  })
  it('converts version 1 data', () => {
    const old = [{ id: 1, type: 'expense', name: 'Tea', amount: 3.1, category: 'food', date: new Date(2026, 11, 3, 23, 30).toISOString() }, { id: 2, type: 'income', name: 'Pay', amount: 10, category: 'salary', date: 'bad' }]
    expect(fromVersion1(old)!.transactions).toEqual([{ id: 'v1_1', kind: 'expense', name: 'Tea', amount: 310, category: 'food', date: '2026-12-03', note: '' }])
    localStorage.setItem(OLD_KEY, JSON.stringify(old))
    expect(loadVault().transactions).toHaveLength(1)
  })
  it('starts empty after damage, and reports a refusal to save', () => {
    localStorage.setItem(KEY, '{broken')
    expect(loadVault()).toEqual(emptyVault())
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full') })
    expect(saveVault(emptyVault())).toBe(false)
    spy.mockRestore()
  })
  it('merges without duplicates and without overwriting', () => {
    const mine = vault([tx({ id: 'a', name: 'Mine' })], { budgets: { food: 1 } })
    const theirs = vault([tx({ id: 'a', name: 'Theirs' }), tx({ id: 'b', category: 'pets' })], { budgets: { food: 2, bills: 3 }, categories: [...DEFAULT_CATEGORIES, { id: 'pets', kind: 'expense', name: 'Pets', icon: 'pet' }] })
    const merged = mergeVaults(mine, theirs)
    expect(merged.transactions.map((t) => [t.id, t.name, t.category])).toEqual([['a', 'Mine', 'food'], ['b', 'Lunch', 'pets']])
    expect(merged.budgets).toEqual({ food: 1, bills: 3 })
  })
  it('writes a CSV that is safe to open in a spreadsheet', () => {
    const csv = toCSV(vault([tx({ name: '=HYPERLINK("x")', note: 'a, "b"' })]))
    expect(csv.split('\r\n')[1]).toBe(`2026-12-10,expense,"'=HYPERLINK(""x"")","Food",-10.00,USD,"a, ""b"""`)
  })
})

it('sample data never reaches into the future', () => {
  for (const now of ['2026-12-17', '2027-01-01', '2028-02-29']) {
    const v = sampleVault(now)
    expect(v.transactions.length).toBeGreaterThan(150)
    expect(v.transactions.every((t) => t.date <= now && t.amount > 0)).toBe(true)
  }
})
