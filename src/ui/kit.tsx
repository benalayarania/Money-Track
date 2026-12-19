import { BookOpen, Briefcase, Bus, CircleEllipsis, Clapperboard, Dumbbell, Gift, HeartPulse, House, PawPrint, Plane, ReceiptText, ShoppingBag, Smartphone, Utensils, Wallet, X, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { IconName, Point } from '../domain/model'
import { useStore, type Toast } from '../store/store'

const ICON: Record<IconName, LucideIcon> = {
  food: Utensils, transport: Bus, home: House, shopping: ShoppingBag, bills: ReceiptText, health: HeartPulse, fun: Clapperboard, salary: Wallet,
  work: Briefcase, gift: Gift, study: BookOpen, travel: Plane, pet: PawPrint, phone: Smartphone, sport: Dumbbell, other: CircleEllipsis,
}
export function CategoryIcon({ name }: { name: IconName }) {
  const Icon = ICON[name]
  return <span className="cat-icon"><Icon aria-hidden /></span>
}

/** Pointer handlers for a gentle 3D tilt with a moving light sheen (fine pointers only, off for reduced motion). */
export const tilt = {
  onPointerMove(e: React.PointerEvent<HTMLElement>) {
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`)
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`)
    if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    el.classList.add('tilting')
    el.style.setProperty('--ry', `${((x - 0.5) * 6).toFixed(2)}deg`)
    el.style.setProperty('--rx', `${((0.5 - y) * 5).toFixed(2)}deg`)
  },
  onPointerLeave(e: React.PointerEvent<HTMLElement>) {
    const el = e.currentTarget
    el.classList.remove('tilting')
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
  },
}

interface ControlProps { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }
export function Field({ label, error, hint, wide, children }: { label: string; error?: string; hint?: string; wide?: boolean; children: (props: ControlProps) => ReactNode }) {
  const id = useId()
  const note = error ?? hint
  return (
    <div className={`field${wide ? ' wide' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className={error ? 'error' : 'hint'}>{note}</p>}
    </div>
  )
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  // Layout effect: the dialog closes before it leaves the page, so the browser gives focus back.
  useLayoutEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={dialog} className="modal" aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <header><h2 id={id}>{title}</h2><button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X aria-hidden /></button></header>
      {children}
    </dialog>
  )
}

export function Toasts() {
  const { toasts, dismiss } = useStore()
  return <div className="toasts" role="status" aria-live="polite">{toasts.map((t) => <ToastItem key={t.id} toast={t} onDone={() => dismiss(t.id)} />)}</div>
}
function ToastItem({ toast, onDone }: { toast: Toast; onDone: () => void }) {
  const [held, setHeld] = useState(false)
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (held) return
    const timer = setTimeout(() => done.current(), 7000)
    return () => clearTimeout(timer)
  }, [held])
  return (
    <div className="toast" onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <span>{toast.text}</span>
      {toast.undo && <button type="button" onClick={() => { toast.undo!(); onDone() }}>Undo</button>}
      <button type="button" className="icon-btn" onClick={onDone} aria-label="Dismiss"><X aria-hidden /></button>
    </div>
  )
}

export function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: [T, string][]; value: T; onChange: (value: T) => void }) {
  return <div className="segmented" role="group" aria-label={label}>{options.map(([v, text]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}</div>
}

export const Empty = ({ title, text, children }: { title: string; text?: string; children?: ReactNode }) => (
  <div className="empty"><strong>{title}</strong>{text && <p>{text}</p>}{children && <div className="empty-actions">{children}</div>}</div>
)

/** Income and expense columns. Values show on hover and focus; the table has every figure. */
export function FlowChart({ title, data, format, axis, series = ['income', 'expense'] }: { title: string; data: Point[]; format: (cents: number) => string; axis: (cents: number) => string; series?: ('income' | 'expense')[] }) {
  const [active, setActive] = useState<number | null>(null)
  const raw = Math.max(...data.flatMap((d) => series.map((s) => d[s])), 100)
  const power = 10 ** Math.floor(Math.log10(raw / 4))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s * 4 >= raw)!
  const top = step * 4
  const name = { income: 'Income', expense: 'Expenses' }
  const dense = data.length > 12
  return (
    <figure className="chart" data-dense={dense || undefined}>
      {series.length > 1 && <figcaption>{series.map((s) => <span key={s}><i className={s} />{name[s]}</span>)}</figcaption>}
      <div className="plot" onMouseLeave={() => setActive(null)}>
        {[0, 1, 2, 3, 4].map((n) => <div key={n} className="grid-line" style={{ bottom: `${n * 25}%` }}><span>{axis(n * step)}</span></div>)}
        <ul>
          {data.map((d, i) => (
            <li
              key={d.title} tabIndex={0} aria-label={`${d.title}: ${series.map((s) => `${name[s].toLowerCase()} ${format(d[s])}`).join(', ')}`}
              onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}
            >
              {series.map((s) => <span key={s} className={`bar ${s}`} style={{ height: `${(d[s] / top) * 100}%` }} />)}
              {(!dense || i % 5 === 0) && <span className="x">{d.label}</span>}
              {active === i && (
                <span className="tip" data-side={i < data.length / 3 ? 'start' : i > (data.length * 2) / 3 ? 'end' : undefined}>
                  <b>{d.title}</b>{series.map((s) => <span key={s}><i className={s} />{name[s]}<em>{format(d[s])}</em></span>)}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <details>
        <summary>Show the figures</summary>
        <div className="figures"><table>
          <caption className="sr-only">{title}</caption>
          <thead><tr><th scope="col">Period</th>{series.map((s) => <th key={s} scope="col">{name[s]}</th>)}</tr></thead>
          <tbody>{data.map((d) => <tr key={d.title}><th scope="row">{d.title}</th>{series.map((s) => <td key={s}>{format(d[s])}</td>)}</tr>)}</tbody>
        </table></div>
      </details>
    </figure>
  )
}
