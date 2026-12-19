import { ArrowRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { budgetStates, byCategory, change as changeOf, filterTransactions, formatDate, formatMoney, monthSeries, NO_FILTER, periodLabel, savingsRate, today, totals, type Transaction } from '../domain/model'
import { sampleVault } from '../domain/sample'
import { useStore } from '../store/store'
import { CategoryIcon, Empty, FlowChart, tilt } from '../ui/kit'
import { BudgetMeter } from './Budgets'
import { TransactionForm } from './TransactionForm'

const percent = (n: number) => `${Math.round(Math.abs(n) * 100)}%`

export function TransactionRow({ t, children }: { t: Transaction; children?: React.ReactNode }) {
  const { vault } = useStore()
  const category = vault.categories.find((c) => c.id === t.category)
  return (
    <li className="tx">
      <CategoryIcon name={category?.icon ?? 'other'} />
      <div><span className="tx-name">{t.name}</span><small>{category?.name ?? 'Other'}{t.note && `, ${t.note}`}</small></div>
      <div className="tx-end"><span className={t.kind === 'income' ? 'money in' : 'money'}>{t.kind === 'income' ? '+' : '−'}{formatMoney(t.amount, vault.currency)}</span><small>{formatDate(t.date)}</small></div>
      {children}
    </li>
  )
}

export function Overview() {
  const { vault, change } = useStore()
  const [adding, setAdding] = useState(false)
  const now = today()
  const month = now.slice(0, 7)
  const money = (n: number) => formatMoney(n, vault.currency)
  const form = adding && <TransactionForm onClose={() => setAdding(false)} />

  if (!vault.transactions.length) {
    return (
      <>
        <h1>Overview</h1>
        <section className="panel">
          <Empty title="Start with your first transaction" text="Everything stays in this browser. Nothing is sent anywhere, and Vault never connects to a bank.">
            <button type="button" className="btn primary" onClick={() => setAdding(true)}><Plus aria-hidden />Add a transaction</button>
            <button type="button" className="btn" onClick={() => change({ ...sampleVault(now), currency: vault.currency }, 'Example data added. You can remove it in Settings.')}>Explore with example data</button>
          </Empty>
        </section>
        {form}
      </>
    )
  }

  const all = totals(vault.transactions)
  const current = totals(vault.transactions, month)
  const spending = byCategory(vault.transactions, 'expense', month)
  const rate = savingsRate(current)
  const budgets = budgetStates(vault, month)
  // Compare with the same number of days last month, so early in the month the change is not misleading.
  const [previous] = monthSeries(vault.transactions, month, 2)
  const before = previousToDate(vault.transactions, now)
  const delta = changeOf(current.expense, before)
  return (
    <>
      <section className="hero" {...tilt}>
        <div>
          <h1>Balance</h1>
          <p className="hero-number">{money(all.net)}</p>
          <p>All income minus all expenses you have recorded</p>
        </div>
        <dl>
          <div><dt>Income this month</dt><dd>{money(current.income)}</dd></div>
          <div><dt>Spent this month</dt><dd>{money(current.expense)}</dd>{delta !== null && <dd className="note">{delta === 0 ? 'Same as' : `${percent(delta)} ${delta > 0 ? 'more' : 'less'} than`} by this day last month</dd>}</div>
          <div><dt>Kept this month</dt><dd>{money(current.net)}</dd>{rate !== null && rate >= 0 && <dd className="note">{percent(rate)} of income</dd>}</div>
        </dl>
      </section>
      <div className="grid">
        <section className="panel span-2">
          <h2>Last six months</h2>
          <FlowChart title="Income and expenses, last six months" data={monthSeries(vault.transactions, month, 6)} format={money} axis={(n) => formatMoney(n, vault.currency, true)} />
        </section>
        <section className="panel">
          <div className="panel-head"><h2>Budgets</h2><a href="#/budgets">Manage</a></div>
          {budgets.length ? <ul className="meters">{budgets.slice(0, 4).map((b) => <li key={b.category}><BudgetMeter budget={b} /></li>)}</ul> : <Empty title="No budgets yet" text="Set a monthly limit for a category."><a className="btn" href="#/budgets">Set a budget</a></Empty>}
        </section>
        <section className="panel span-2">
          <div className="panel-head"><h2>Recent transactions</h2><a href="#/transactions">See all<ArrowRight aria-hidden /></a></div>
          <ul>{filterTransactions(vault, NO_FILTER).slice(0, 6).map((t) => <TransactionRow key={t.id} t={t} />)}</ul>
        </section>
        <section className="panel">
          <h2>Top spending, {periodLabel(month)}</h2>
          {spending.length ? <CategoryBars rows={spending.slice(0, 6)} /> : <Empty title="No spending this month" text={previous.expense ? `You spent ${money(previous.expense)} last month.` : undefined} />}
        </section>
      </div>
      {form}
    </>
  )
}

function previousToDate(list: Transaction[], now: string): number {
  const month = now.slice(0, 7)
  const [y, m] = month.split('-').map(Number)
  const last = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
  return totals(list.filter((t) => t.date <= `${last}-${now.slice(8)}`), last).expense
}

export function CategoryBars({ rows }: { rows: { category: string; total: number; share: number }[] }) {
  const { vault } = useStore()
  const top = rows[0]?.total ?? 1
  return (
    <ul className="cat-bars">
      {rows.map((r) => {
        const c = vault.categories.find((x) => x.id === r.category)
        return (
          <li key={r.category}>
            <CategoryIcon name={c?.icon ?? 'other'} />
            <span>{c?.name ?? 'Other'}</span><span className="money">{formatMoney(r.total, vault.currency)}</span>
            <span className="track"><span style={{ width: `${(r.total / top) * 100}%` }} /></span><small>{percent(r.share)}</small>
          </li>
        )
      })}
    </ul>
  )
}
