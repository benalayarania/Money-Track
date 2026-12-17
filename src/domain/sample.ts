/** Invented example data since January of last year, so the charts have something to show. */

import { DEFAULT_CATEGORIES, daysInMonth, emptyVault, shiftPeriod, type Kind, type Transaction, type Vault } from './model'

const REGULAR: [name: string, category: string, kind: Kind, day: number, dollars: number][] = [
  ['Salary', 'salary', 'income', 1, 2450],
  ['Rent', 'housing', 'expense', 3, 780],
  ['Electricity and water', 'bills', 'expense', 8, 74],
  ['Internet and phone', 'bills', 'expense', 12, 45],
  ['Gym', 'health', 'expense', 5, 29],
]
const VARIED: [name: string, category: string, low: number, high: number, perMonth: number][] = [
  ['Groceries', 'food', 28, 84, 5],
  ['Lunch', 'food', 9, 18, 4],
  ['Dinner with friends', 'food', 22, 48, 1],
  ['Train pass', 'transport', 32, 32, 1],
  ['Taxi', 'transport', 8, 21, 2],
  ['Clothes', 'shopping', 25, 130, 1],
  ['Books', 'shopping', 12, 35, 1],
  ['Cinema', 'entertain', 11, 24, 1],
  ['Concert', 'entertain', 30, 65, 0.4],
  ['Pharmacy', 'health', 8, 32, 0.6],
]

export function sampleVault(now: string): Vault {
  let seed = 7
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const transactions: Transaction[] = []
  const add = (month: string, day: number, name: string, category: string, kind: Kind, dollars: number) => {
    const date = `${month}-${String(Math.min(day, daysInMonth(month))).padStart(2, '0')}`
    if (date <= now) transactions.push({ id: `sample_${transactions.length}`, name, category, kind, amount: Math.round(dollars * 100), date, note: '' })
  }
  for (let back = 11 + Number(now.slice(5, 7)); back >= 0; back--) {
    const month = shiftPeriod(now.slice(0, 7), -back)
    for (const [name, category, kind, day, dollars] of REGULAR) add(month, day, name, category, kind, category === 'bills' ? dollars * (0.85 + random() * 0.35) : dollars)
    for (const [name, category, low, high, perMonth] of VARIED) {
      const count = Math.floor(perMonth) + (random() < perMonth % 1 ? 1 : 0)
      for (let i = 0; i < count; i++) add(month, 1 + Math.floor(random() * 28), name, category, 'expense', low + random() * (high - low))
    }
    if (random() < 0.45) add(month, 18, 'Website project', 'freelance', 'income', 180 + random() * 420)
  }
  return { ...emptyVault(), categories: DEFAULT_CATEGORIES, transactions, budgets: { food: 42000, transport: 8000, shopping: 12000, entertain: 6000, bills: 13000 } }
}
