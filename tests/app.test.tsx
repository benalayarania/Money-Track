import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../src/App'
import { KEY, loadVault, toBackup } from '../src/domain/files'
import { sampleVault } from '../src/domain/sample'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 17, 9) })
  localStorage.clear()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const start = (path = '/', sample = true) => {
  if (sample) localStorage.setItem(KEY, toBackup(sampleVault('2026-12-17')))
  window.location.hash = path
  render(<App />)
  return userEvent.setup()
}

it('guides a new user, then adds the first expense after fixing errors', async () => {
  const user = start('/', false)
  expect(screen.getByText('Start with your first transaction')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Add a transaction' }))
  const form = within(screen.getByRole('dialog'))
  await user.type(form.getByLabelText('Amount (USD)'), 'abc')
  await user.click(form.getByRole('button', { name: 'Add transaction' }))
  expect(form.getByLabelText('Amount (USD)')).toHaveFocus()
  expect(form.getByLabelText('Amount (USD)')).toHaveAccessibleDescription(/above 0/)
  await user.clear(form.getByLabelText('Amount (USD)'))
  await user.type(form.getByLabelText('Amount (USD)'), '12,50')
  await user.type(form.getByLabelText('Description'), 'Bus ticket')
  await user.click(form.getByRole('radio', { name: 'Transport' }))
  await user.click(form.getByRole('button', { name: 'Add transaction' }))
  expect(loadVault().transactions).toMatchObject([{ name: 'Bus ticket', amount: 1250, category: 'transport', date: '2026-12-17' }])
  expect(screen.getAllByText('-$12.50')).toHaveLength(2) // balance and month
})

it('switches categories with the type', async () => {
  const user = start()
  await user.click(screen.getByRole('button', { name: 'Add' }))
  const form = within(screen.getByRole('dialog'))
  await user.click(form.getByRole('button', { name: 'Income' }))
  expect(form.getByRole('radio', { name: 'Salary' })).toBeChecked()
  expect(form.queryByRole('radio', { name: 'Food' })).not.toBeInTheDocument()
})

it('edits, deletes and restores a transaction', async () => {
  const user = start('/transactions')
  const before = loadVault().transactions.length
  await user.type(screen.getByRole('searchbox'), 'rent')
  await user.click(screen.getAllByRole('button', { name: 'Edit Rent' })[0])
  const amount = screen.getByLabelText('Amount (USD)')
  expect(amount).toHaveValue('780.00')
  await user.clear(amount)
  await user.type(amount, '800')
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(screen.getByText('−$800.00')).toBeInTheDocument()
  await user.click(screen.getAllByRole('button', { name: 'Delete Rent' })[0])
  expect(loadVault().transactions).toHaveLength(before - 1)
  await user.click(screen.getAllByRole('button', { name: 'Undo' }).at(-1)!)
  expect(loadVault().transactions).toHaveLength(before)
})

it('sets and removes a budget', async () => {
  const user = start('/budgets')
  await user.click(screen.getByRole('button', { name: 'Health' }))
  await user.type(screen.getByLabelText('Monthly limit (USD)'), '20')
  await user.click(screen.getByRole('button', { name: 'Save budget' }))
  expect(screen.getByRole('meter', { name: 'Health budget' })).toBeInTheDocument()
  expect(screen.getByText(/^Over by/)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Change Health budget' }))
  await user.click(screen.getByRole('button', { name: 'Remove' }))
  expect(loadVault().budgets.health).toBeUndefined()
})

it('adds a category, refuses a duplicate name, and deletes safely', async () => {
  const user = start('/settings')
  await user.click(screen.getAllByRole('button', { name: 'Add' })[1])
  const name = screen.getByLabelText('Name')
  await user.type(name, 'food')
  await user.click(screen.getByRole('button', { name: 'Add category' }))
  expect(name).toHaveAccessibleDescription(/already have/)
  await user.clear(name)
  await user.type(name, 'Pets')
  await user.click(screen.getByRole('button', { name: 'Add category' }))
  expect(loadVault().categories.some((c) => c.name === 'Pets')).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Delete Food' }))
  expect(loadVault().transactions.some((t) => t.category === 'food')).toBe(false)
  expect(screen.queryByRole('button', { name: 'Delete Other' })).not.toBeInTheDocument()
})

it('imports a backup and explains a wrong file', async () => {
  const user = start('/settings', false)
  const input = screen.getByLabelText('Backup file', { selector: 'input' })
  await user.upload(input, new File(['hello'], 'x.json', { type: 'application/json' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('not a Vault backup')
  await user.upload(input, new File([toBackup(sampleVault('2026-12-17'))], 'b.json', { type: 'application/json' }))
  await user.click(await screen.findByRole('button', { name: 'Import' }))
  expect(loadVault().transactions.length).toBeGreaterThan(150)
})

it('moves between periods but not into the future', async () => {
  const user = start('/statistics')
  expect(screen.getByRole('heading', { name: 'December 2026' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled()
  await user.click(screen.getByRole('button', { name: 'Previous month' }))
  expect(screen.getByRole('heading', { name: 'November 2026' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Year' }))
  expect(screen.getByRole('heading', { name: '2026' })).toBeInTheDocument()
})

it('remembers the theme', async () => {
  const user = start()
  await user.click(screen.getByRole('button', { name: 'Use dark theme' }))
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('vault_theme')).toBe('dark')
})
