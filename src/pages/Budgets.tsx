import { Check, CircleAlert, Pencil, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { amountToText, budgetStates, formatMoney, parseAmount, periodLabel, today, type BudgetState } from '../domain/model'
import { useForm } from '../lib/useForm'
import { useStore } from '../store/store'
import { CategoryIcon, Empty, Field, Modal } from '../ui/kit'

const STATE = {
  ok: { icon: Check, text: (left: string) => `${left} left` },
  near: { icon: TriangleAlert, text: (left: string) => `Almost used, ${left} left` },
  over: { icon: CircleAlert, text: (left: string) => `Over by ${left}` },
}

export function BudgetMeter({ budget }: { budget: BudgetState }) {
  const { vault } = useStore()
  const category = vault.categories.find((c) => c.id === budget.category)!
  const money = (n: number) => formatMoney(n, vault.currency)
  const { icon: Icon, text } = STATE[budget.state]
  return (
    <div className="meter" data-state={budget.state}>
      <div className="meter-top"><span>{category.name}</span><span className="money">{money(budget.spent)} <small>of {money(budget.limit)}</small></span></div>
      <div className="track" role="meter" aria-label={`${category.name} budget`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(budget.ratio * 100))} aria-valuetext={`${Math.round(budget.ratio * 100)}% used`}>
        <span style={{ width: `${Math.min(budget.ratio, 1) * 100}%` }} />
      </div>
      <p><Icon aria-hidden />{text(money(Math.abs(budget.left)))}</p>
    </div>
  )
}

export function Budgets() {
  const { vault } = useStore()
  const [editing, setEditing] = useState<string | null>(null)
  const month = today().slice(0, 7)
  const states = budgetStates(vault, month)
  const without = vault.categories.filter((c) => c.kind === 'expense' && !vault.budgets[c.id])
  const limit = states.reduce((s, b) => s + b.limit, 0), spent = states.reduce((s, b) => s + b.spent, 0)
  return (
    <>
      <div className="page-head"><div><h1>Budgets</h1><p>{periodLabel(month)}. Budgets start again on the first of each month.</p></div></div>
      <section className="panel">
        {states.length ? (
          <>
            <p className="budget-sum"><strong>{formatMoney(spent, vault.currency)}</strong> spent of {formatMoney(limit, vault.currency)} budgeted</p>
            <ul className="meters wide-meters">
              {states.map((b) => <li key={b.category}><BudgetMeter budget={b} /><button type="button" className="icon-btn" onClick={() => setEditing(b.category)} aria-label={`Change ${vault.categories.find((c) => c.id === b.category)!.name} budget`}><Pencil aria-hidden /></button></li>)}
            </ul>
          </>
        ) : <Empty title="No budgets yet" text="Pick a category below and set how much you want to spend each month." />}
      </section>
      {without.length > 0 && (
        <section className="panel">
          <h2>Add a budget</h2>
          <div className="chips">{without.map((c) => <button key={c.id} type="button" className="chip" onClick={() => setEditing(c.id)}><CategoryIcon name={c.icon} />{c.name}</button>)}</div>
        </section>
      )}
      {editing && <BudgetForm category={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function BudgetForm({ category, onClose }: { category: string; onClose: () => void }) {
  const { vault, change } = useStore()
  const name = vault.categories.find((c) => c.id === category)!.name
  const existing = vault.budgets[category]
  const { bind, errors, formProps } = useForm({ amount: existing ? amountToText(existing) : '' }, (v) => (parseAmount(v.amount) === null ? { amount: 'Enter an amount above 0, such as 300.' } : {}), (v) => {
    change({ ...vault, budgets: { ...vault.budgets, [category]: parseAmount(v.amount)! } }, `${name} budget saved.`)
    onClose()
  })
  const remove = () => {
    const { [category]: _removed, ...budgets } = vault.budgets
    change({ ...vault, budgets }, `${name} budget removed.`)
    onClose()
  }
  return (
    <Modal title={`${name} budget`} onClose={onClose}>
      <form {...formProps} className="form">
        <Field label={`Monthly limit (${vault.currency})`} error={errors.amount} wide>{(p) => <input {...p} {...bind('amount')} className="amount-input" inputMode="decimal" placeholder="0.00" autoComplete="off" autoFocus />}</Field>
        <div className="form-actions">
          {existing && <button type="button" className="btn danger-text start" onClick={remove}>Remove</button>}
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary">Save budget</button>
        </div>
      </form>
    </Modal>
  )
}
