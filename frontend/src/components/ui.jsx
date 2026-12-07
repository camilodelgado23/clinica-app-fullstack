// Componentes de interfaz reutilizables (Tailwind CSS).
import { useEffect } from 'react'

const cx = (...c) => c.filter(Boolean).join(' ')

export function Button({ variant = 'primary', size = 'md', className, ...props }) {
  const variants = {
    primary: 'bg-action text-paper shadow-[0_4px_10px_rgba(0,0,0,0.05)] hover:bg-action/90 disabled:bg-action/50',
    dark: 'bg-ink text-paper shadow-[0_4px_10px_rgba(0,0,0,0.05)] hover:bg-ink/90 disabled:bg-ink/50',
    ghost: 'border border-fog bg-transparent text-ink hover:bg-mist disabled:text-slate',
    danger: 'border border-fog bg-transparent text-ink hover:bg-mist disabled:text-slate',
  }
  const sizes = { sm: 'h-[30px] px-3 text-xs', md: 'h-10 px-5 text-sm' }
  return (
    <button
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-full font-medium transition-colors disabled:cursor-not-allowed',
        variants[variant], sizes[size], className,
      )}
      {...props}
    />
  )
}

export function Eyebrow({ children, className }) {
  if (!children) return null
  return <p className={cx('text-xs font-medium uppercase tracking-[0.2em] text-ember', className)}>{children}</p>
}

export function Field({ label, error, children, className }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{error}</span>}
    </label>
  )
}

const inputCls =
  'h-11 w-full rounded-[6px] border border-fog bg-paper px-3 text-sm text-ink outline-none focus:outline-2 focus:outline-action focus:outline-offset-1'

export const Input = (props) => <input className={inputCls} {...props} />
export const Textarea = (props) => <textarea className={cx(inputCls, 'h-auto min-h-24 py-2')} {...props} />
export const Select = ({ children, ...props }) => (
  <select className={inputCls} {...props}>
    {children}
  </select>
)

export function Card({ title, actions, children, className }) {
  return (
    <section className={cx('rounded-card border border-fog bg-paper', className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-fog px-6 py-4">
          <h2 className="text-lg font-medium text-ink">{title}</h2>
          <div className="flex flex-wrap gap-2">{actions}</div>
        </header>
      )}
      <div className="p-6">{children}</div>
    </section>
  )
}

export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <Eyebrow className="mb-2">{eyebrow}</Eyebrow>
        <h1 className="text-[44px] font-bold leading-[1.07] tracking-[-0.01em] text-ink">{title}</h1>
        {subtitle && <p className="mt-2 text-base text-slate">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-end gap-2">{actions}</div>
    </div>
  )
}

const ESTADO_ESTILO = {
  programada: 'border border-fog text-slate',
  confirmada: 'bg-ice text-indigo',
  atendida: 'bg-ink text-paper',
  cancelada: 'border border-dashed border-steel text-slate line-through',
  no_asistio: 'bg-mist text-ink',
}
export const ESTADO_TEXTO = {
  programada: 'Programada',
  confirmada: 'Confirmada',
  atendida: 'Atendida',
  cancelada: 'Cancelada',
  no_asistio: 'No asistió',
}

export function EstadoBadge({ estado }) {
  return (
    <span className={cx('inline-flex h-6 items-center rounded-full px-3 text-xs font-medium', ESTADO_ESTILO[estado])}>
      {ESTADO_TEXTO[estado] || estado}
    </span>
  )
}

export function Alert({ kind = 'error', children }) {
  if (!children) return null
  const styles = {
    error: 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300',
    ok: 'border-fog bg-mist text-ink',
    info: 'border-[#bfdbfe] bg-ice text-indigo dark:border-[#1e3a5f]',
  }
  return <div className={cx('rounded-[12px] border px-4 py-3 text-sm', styles[kind])}>{children}</div>
}

export function Modal({ open, title, onClose, children, wide }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:p-10" onMouseDown={onClose}>
      <div
        className={cx(
          'w-full rounded-2xl border border-fog bg-paper shadow-[0_20px_25px_-5px_rgba(0,0,0,0.05),0_8px_10px_-6px_rgba(0,0,0,0.05)]',
          wide ? 'max-w-3xl' : 'max-w-lg',
        )}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <header className="flex items-center justify-between border-b border-fog px-6 py-4">
          <h2 className="text-lg font-medium text-ink">{title}</h2>
          <button onClick={onClose} className="rounded-full p-1 text-slate hover:bg-mist" aria-label="Cerrar">
            ✕
          </button>
        </header>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}

export const Empty = ({ children }) => <p className="py-8 text-center text-sm text-slate">{children}</p>
export const Loading = () => <p className="py-8 text-center text-sm text-slate">Cargando…</p>

export function Table({ head, children }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-fog text-xs uppercase tracking-[0.05em] text-slate">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-3 py-2 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-mist">{children}</tbody>
      </table>
    </div>
  )
}

export const Td = ({ className, ...p }) => <td className={cx('px-3 py-3 align-top', className)} {...p} />

export function Segmented({ options, value, onChange }) {
  return (
    <div className="inline-flex rounded-full bg-mist p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            'rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
            value === o.value
              ? 'bg-paper text-ink shadow-[0_4px_10px_rgba(0,0,0,0.05)]'
              : 'text-slate hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

// Fechas
export const fmtFechaHora = (iso) =>
  new Date(iso).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
export const fmtHora = (iso) => new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false })
export const fmtFecha = (iso) => new Date(iso + (iso.length === 10 ? 'T00:00' : '')).toLocaleDateString('es-CO', { dateStyle: 'medium' })
export const hoyISO = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export const sumarDias = (iso, n) => {
  const d = new Date(iso + 'T00:00')
  d.setDate(d.getDate() + n)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
