import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { byCategory, change as changeOf, daySeries, formatMoney, monthSeries, periodLabel, savingsRate, shiftPeriod, today, totals, type Kind } from '../domain/model'
import { useStore } from '../store/store'
import { Empty, FlowChart, Segmented } from '../ui/kit'
import { CategoryBars } from './Overview'

export function Statistics() {
  const { vault } = useStore()
  const [span, setSpan] = useState<'month' | 'year'>('month')
  const [month, setMonth] = useState(today().slice(0, 7))
  const [kind, setKind] = useState<Kind>('expense')
  const period = span === 'month' ? month : month.slice(0, 4)
  const before = shiftPeriod(period, -1)
  const money = (n: number) => formatMoney(n, vault.currency)
  const now = totals(vault.transactions, period)
  const last = totals(vault.transactions, before)
  const rate = savingsRate(now)
  const shares = byCategory(vault.transactions, kind, period)
  const move = (by: number) => setMonth(span === 'month' ? shiftPeriod(month, by) : `${shiftPeriod(period, by)}${month.slice(4)}`)
  const versus = (a: number, b: number) => {
    const c = changeOf(a, b)
    return c === null ? `Nothing recorded in ${periodLabel(before)}` : `${c >= 0 ? '+' : '−'}${Math.round(Math.abs(c) * 100)}% compared with ${periodLabel(before)}`
  }
  return (
    <>
      <div className="page-head">
        <h1>Statistics</h1>
        <Segmented label="Period length" options={[['month', 'Month'], ['year', 'Year']]} value={span} onChange={setSpan} />
      </div>
      <div className="period">
        <button type="button" className="icon-btn" onClick={() => move(-1)} aria-label={`Previous ${span}`}><ChevronLeft aria-hidden /></button>
        <h2 aria-live="polite">{periodLabel(period)}</h2>
        <button type="button" className="icon-btn" onClick={() => move(1)} aria-label={`Next ${span}`} disabled={shiftPeriod(period, 1) > today()}><ChevronRight aria-hidden /></button>
      </div>
      <dl className="stats">
        <div className="panel"><dt>Income</dt><dd>{money(now.income)}</dd><dd className="note">{versus(now.income, last.income)}</dd></div>
        <div className="panel"><dt>Expenses</dt><dd>{money(now.expense)}</dd><dd className="note">{versus(now.expense, last.expense)}</dd></div>
        <div className="panel"><dt>Kept</dt><dd>{money(now.net)}</dd><dd className="note">{rate === null ? 'No income recorded' : rate < 0 ? 'More spent than earned' : `${Math.round(rate * 100)}% of income`}</dd></div>
      </dl>
      <div className="grid">
        <section className="panel span-2">
          <h2>{span === 'month' ? 'Spending by day' : 'Income and expenses by month'}</h2>
          {now.income + now.expense === 0 ? <Empty title={`Nothing recorded in ${periodLabel(period)}`} /> : span === 'month'
            ? <FlowChart title={`Spending by day, ${periodLabel(period)}`} data={daySeries(vault.transactions, month)} series={['expense']} format={money} axis={(n) => formatMoney(n, vault.currency, true)} />
            : <FlowChart title={`Income and expenses, ${period}`} data={monthSeries(vault.transactions, `${period}-12`, 12)} format={money} axis={(n) => formatMoney(n, vault.currency, true)} />}
        </section>
        <section className="panel">
          <div className="panel-head"><h2>By category</h2><Segmented label="Show" options={[['expense', 'Expenses'], ['income', 'Income']]} value={kind} onChange={setKind} /></div>
          {shares.length ? <CategoryBars rows={shares} /> : <Empty title={kind === 'expense' ? 'No expenses' : 'No income'} />}
        </section>
      </div>
    </>
  )
}
