import { Download, FileSpreadsheet, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { useRef, useState, type ChangeEvent } from 'react'
import { download, mergeVaults, parseVault, toBackup, toCSV, type Parsed } from '../domain/files'
import { CURRENCIES, FALLBACK, ICONS, emptyVault, today, withoutCategory, type Category, type Currency } from '../domain/model'
import { useForm } from '../lib/useForm'
import { newId, useStore } from '../store/store'
import { CategoryIcon, Field, Modal } from '../ui/kit'

export function Settings() {
  const { vault, change, notify } = useStore()
  const [editing, setEditing] = useState<Category | null>(null)
  const [incoming, setIncoming] = useState<Parsed | null>(null)
  const [error, setError] = useState('')
  const [erasing, setErasing] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const count = vault.transactions.length

  const read = async (e: ChangeEvent<HTMLInputElement>) => {
    const chosen = e.target.files?.[0]
    e.target.value = '' // so the same file can be chosen again
    setError('')
    if (!chosen) return
    if (chosen.size > 10_000_000) return setError('This file is larger than 10 MB, so it is not a Vault backup.')
    let parsed: Parsed | null = null
    try { parsed = parseVault(JSON.parse(await chosen.text())) } catch { /* not JSON */ }
    if (parsed) setIncoming(parsed)
    else setError('This file is not a Vault backup. Choose a .json file exported from this page.')
  }
  const save = (kind: 'json' | 'csv') => {
    if (kind === 'json') download(`vault-backup-${today()}.json`, toBackup(vault), 'application/json')
    else download(`vault-transactions-${today()}.csv`, toCSV(vault), 'text/csv')
    notify(kind === 'json' ? 'Backup exported.' : 'Spreadsheet exported.')
  }
  const addCategory = (kind: Category['kind']) => setEditing({ id: '', kind, name: '', icon: 'other' })

  return (
    <>
      <h1>Settings</h1>
      <div className="grid two">
        {(['expense', 'income'] as const).map((kind) => (
          <section key={kind} className="panel">
            <div className="panel-head"><h2>{kind === 'expense' ? 'Expense categories' : 'Income categories'}</h2><button type="button" className="btn small" onClick={() => addCategory(kind)}><Plus aria-hidden />Add</button></div>
            <ul className="cat-list">
              {vault.categories.filter((c) => c.kind === kind).map((c) => (
                <li key={c.id}>
                  <CategoryIcon name={c.icon} /><span>{c.name}</span>
                  <button type="button" className="icon-btn" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}><Pencil aria-hidden /></button>
                  {c.id !== FALLBACK[kind] && <button type="button" className="icon-btn" onClick={() => change(withoutCategory(vault, c.id), `${c.name} deleted. Its transactions are now in Other.`)} aria-label={`Delete ${c.name}`}><Trash2 aria-hidden /></button>}
                </li>
              ))}
            </ul>
          </section>
        ))}
        <section className="panel">
          <h2>Currency</h2>
          <Field label="Show amounts in" hint="This changes the symbol only. Amounts are not converted.">
            {(p) => <select {...p} value={vault.currency} onChange={(e) => change({ ...vault, currency: e.target.value as Currency }, `Amounts now show in ${e.target.value}.`)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>}
          </Field>
        </section>
        <section className="panel">
          <h2>Your data</h2>
          <p>{count} {count === 1 ? 'transaction is' : 'transactions are'} stored in this browser only. Clearing the browser’s data erases {count === 1 ? 'it' : 'them'}, so export a backup from time to time.</p>
          <div className="data-actions">
            <button type="button" className="btn" onClick={() => save('json')}><Download aria-hidden />Export backup</button>
            <button type="button" className="btn" onClick={() => save('csv')} disabled={!count}><FileSpreadsheet aria-hidden />Export CSV</button>
            <button type="button" className="btn" onClick={() => file.current!.click()}><Upload aria-hidden />Import backup</button>
            <input ref={file} type="file" accept=".json,application/json" onChange={read} hidden aria-label="Backup file" />
            <button type="button" className="btn danger-text" onClick={() => setErasing(true)}><Trash2 aria-hidden />Erase everything</button>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
        </section>
      </div>
      {editing && <CategoryForm category={editing} onClose={() => setEditing(null)} />}
      {incoming && (
        <Modal title="Import backup" onClose={() => setIncoming(null)}>
          <p>This file has {incoming.vault.transactions.length} transactions and {incoming.vault.categories.length} categories.{incoming.skipped > 0 && ` ${incoming.skipped} damaged entries will be left out.`}</p>
          <div className="form-actions">
            <button type="button" className="btn" onClick={() => setIncoming(null)}>Cancel</button>
            {count > 0 && <button type="button" className="btn" onClick={() => { change(mergeVaults(vault, incoming.vault), 'Backup added to your data.'); setIncoming(null) }}>Add to my data</button>}
            <button type="button" className="btn primary" onClick={() => { change(incoming.vault, 'Backup restored.'); setIncoming(null) }}>{count ? 'Replace my data' : 'Import'}</button>
          </div>
        </Modal>
      )}
      {erasing && (
        <Modal title="Erase everything?" onClose={() => setErasing(false)}>
          <p>All transactions, budgets and custom categories will be removed. You can undo this for a few seconds.</p>
          <div className="form-actions">
            <button type="button" className="btn" onClick={() => setErasing(false)} autoFocus>Keep my data</button>
            <button type="button" className="btn danger" onClick={() => { change({ ...emptyVault(), currency: vault.currency }, 'Everything erased.'); setErasing(false) }}>Erase</button>
          </div>
        </Modal>
      )}
    </>
  )
}

function CategoryForm({ category, onClose }: { category: Category; onClose: () => void }) {
  const { vault, change } = useStore()
  const isNew = !category.id
  const validate = (c: Category) => {
    const name = c.name.trim().toLowerCase()
    if (!name) return { name: 'Give the category a name.' }
    return vault.categories.some((x) => x.kind === c.kind && x.id !== c.id && x.name.toLowerCase() === name) ? { name: 'You already have a category with this name.' } : {}
  }
  const { values, set, bind, errors, formProps } = useForm(category, validate, (c) => {
    const saved = { ...c, id: c.id || newId(), name: c.name.trim() }
    change({ ...vault, categories: isNew ? [...vault.categories, saved] : vault.categories.map((x) => (x.id === saved.id ? saved : x)) }, `${saved.name} ${isNew ? 'added' : 'updated'}.`)
    onClose()
  })
  return (
    <Modal title={isNew ? 'New category' : 'Edit category'} onClose={onClose}>
      <form {...formProps} className="form">
        <Field label="Name" error={errors.name} wide>{(p) => <input {...p} {...bind('name')} maxLength={30} autoComplete="off" autoFocus />}</Field>
        <fieldset className="wide"><legend>Icon</legend>
          <div className="icon-grid">{ICONS.map((i) => <label key={i} className="cat-tile"><input type="radio" name="icon" checked={values.icon === i} onChange={() => set({ icon: i })} aria-label={i} /><CategoryIcon name={i} /></label>)}</div>
        </fieldset>
        <div className="form-actions"><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="submit" className="btn primary">{isNew ? 'Add category' : 'Save'}</button></div>
      </form>
    </Modal>
  )
}
