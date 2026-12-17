import { FALLBACK, amountToText, parseAmount, today, validateTransaction, type Transaction, type TransactionInput } from '../domain/model'
import { useForm } from '../lib/useForm'
import { newId, useStore } from '../store/store'
import { CategoryIcon, Field, Modal, Segmented } from '../ui/kit'

export function TransactionForm({ transaction, onClose }: { transaction?: Transaction; onClose: () => void }) {
  const { vault, change } = useStore()
  const initial: TransactionInput = transaction
    ? { ...transaction, amount: amountToText(transaction.amount) }
    : { kind: 'expense', name: '', amount: '', category: vault.categories.find((c) => c.kind === 'expense')!.id, date: today(), note: '' }
  const { values, set, bind, errors, formProps } = useForm(initial, validateTransaction, (v) => {
    const saved: Transaction = { ...v, id: transaction?.id ?? newId(), name: v.name.trim(), note: v.note.trim(), amount: parseAmount(v.amount)! }
    const transactions = transaction ? vault.transactions.map((t) => (t.id === saved.id ? saved : t)) : [...vault.transactions, saved]
    change({ ...vault, transactions }, transaction ? 'Transaction updated.' : `${v.kind === 'income' ? 'Income' : 'Expense'} added.`)
    onClose()
  })
  return (
    <Modal title={transaction ? 'Edit transaction' : 'New transaction'} onClose={onClose}>
      <form {...formProps} className="form">
        <div className="wide">
          <Segmented label="Type" options={[['expense', 'Expense'], ['income', 'Income']]} value={values.kind} onChange={(kind) => set({ kind, category: vault.categories.find((c) => c.kind === kind)?.id ?? FALLBACK[kind] })} />
        </div>
        <Field label={`Amount (${vault.currency})`} error={errors.amount}>{(p) => <input {...p} {...bind('amount')} className="amount-input" inputMode="decimal" autoComplete="off" placeholder="0.00" autoFocus />}</Field>
        <Field label="Date" error={errors.date}>{(p) => <input {...p} {...bind('date')} type="date" />}</Field>
        <Field label="Description" error={errors.name} wide>{(p) => <input {...p} {...bind('name')} maxLength={80} autoComplete="off" />}</Field>
        <fieldset className="wide">
          <legend>Category</legend>
          <div className="cat-grid">
            {vault.categories.filter((c) => c.kind === values.kind).map((c) => (
              <label key={c.id} className="cat-tile">
                <input type="radio" name="category" value={c.id} checked={values.category === c.id} onChange={() => set({ category: c.id })} />
                <CategoryIcon name={c.icon} /><span>{c.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Note (optional)" wide>{(p) => <input {...p} {...bind('note')} maxLength={300} autoComplete="off" />}</Field>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary">{transaction ? 'Save changes' : 'Add transaction'}</button>
        </div>
      </form>
    </Modal>
  )
}
