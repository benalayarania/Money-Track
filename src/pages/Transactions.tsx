import { Pencil, Search, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { NO_FILTER, filterTransactions, formatMoney, periodLabel, totals, type Filter, type Transaction } from '../domain/model'
import { useStore } from '../store/store'
import { Empty, Segmented } from '../ui/kit'
import { TransactionRow } from './Overview'
import { TransactionForm } from './TransactionForm'

const PAGE = 40

export function Transactions() {
  const { vault, change } = useStore()
  const [filter, setFilter] = useState<Filter>(NO_FILTER)
  const [shown, setShown] = useState(PAGE)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const searchId = useId()
  const update = (patch: Partial<Filter>) => { setFilter({ ...filter, ...patch }); setShown(PAGE) }
  const found = filterTransactions(vault, filter)
  const sum = totals(found)
  const months = [...new Set(vault.transactions.map((t) => t.date.slice(0, 7)))].sort().reverse()
  const filtered = JSON.stringify(filter) !== JSON.stringify(NO_FILTER)
  const groups = new Map<string, Transaction[]>()
  for (const t of found.slice(0, shown)) groups.set(t.date.slice(0, 7), [...(groups.get(t.date.slice(0, 7)) ?? []), t])
  const remove = (t: Transaction) => change({ ...vault, transactions: vault.transactions.filter((x) => x.id !== t.id) }, `“${t.name}” deleted.`)

  return (
    <>
      <h1>Transactions</h1>
      <section className="panel">
        <div className="filters">
          <div className="search">
            <label htmlFor={searchId} className="sr-only">Search transactions</label><Search aria-hidden />
            <input id={searchId} type="search" placeholder="Search transactions" value={filter.query} onChange={(e) => update({ query: e.target.value })} />
          </div>
          <Segmented label="Type" options={[['all', 'All'], ['expense', 'Expenses'], ['income', 'Income']]} value={filter.kind} onChange={(kind) => update({ kind, category: 'all' })} />
          <select aria-label="Category" value={filter.category} onChange={(e) => update({ category: e.target.value })}>
            <option value="all">All categories</option>
            {(['expense', 'income'] as const).filter((k) => filter.kind === 'all' || filter.kind === k).map((k) => (
              <optgroup key={k} label={k === 'expense' ? 'Expenses' : 'Income'}>{vault.categories.filter((c) => c.kind === k).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
            ))}
          </select>
          <select aria-label="Month" value={filter.period} onChange={(e) => update({ period: e.target.value })}>
            <option value="">All time</option>
            {months.map((m) => <option key={m} value={m}>{periodLabel(m)}</option>)}
          </select>
        </div>
        <p className="result" aria-live="polite">
          {found.length} {found.length === 1 ? 'transaction' : 'transactions'}{found.length > 0 && <>: {formatMoney(sum.income, vault.currency)} in, {formatMoney(sum.expense, vault.currency)} out</>}
          {filtered && <button type="button" className="link" onClick={() => update(NO_FILTER)}>Clear filters</button>}
        </p>
        {[...groups].map(([month, list]) => (
          <section key={month} className="month">
            <h2>{periodLabel(month)}</h2>
            <ul>
              {list.map((t) => (
                <TransactionRow key={t.id} t={t}>
                  <span className="tx-actions">
                    <button type="button" className="icon-btn" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`}><Pencil aria-hidden /></button>
                    <button type="button" className="icon-btn" onClick={() => remove(t)} aria-label={`Delete ${t.name}`}><Trash2 aria-hidden /></button>
                  </span>
                </TransactionRow>
              ))}
            </ul>
          </section>
        ))}
        {!found.length && (filtered ? <Empty title="Nothing matches these filters" /> : <Empty title="No transactions yet" text="Use “Add” at the top of the page." />)}
        {found.length > shown && <button type="button" className="btn show-more" onClick={() => setShown(shown + PAGE)}>Show more ({found.length - shown} left)</button>}
      </section>
      {editing && <TransactionForm transaction={editing} onClose={() => setEditing(null)} />}
    </>
  )
}
