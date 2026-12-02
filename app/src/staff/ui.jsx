import { useEffect, useState } from 'react'
import { X, Loader2 } from 'lucide-react'
import { fmtMoney } from '../lib/settings'

export function Card({ children, className = '', ...rest }) {
  return <div {...rest} className={`bg-white rounded-2xl shadow-[0_6px_24px_-12px_rgba(14,92,79,0.25)] border border-primary/8 ${className}`}>{children}</div>
}

export function Btn({ children, onClick, variant = 'primary', size = 'md', disabled, type = 'button', className = '' }) {
  const v = {
    primary: 'bg-primary text-white hover:bg-primary/90',
    secondary: 'bg-secondary/15 text-secondary hover:bg-secondary/25',
    ghost: 'bg-primary/6 text-primary hover:bg-primary/12',
    danger: 'bg-red-50 text-red-700 hover:bg-red-100',
    success: 'bg-emerald-600 text-white hover:bg-emerald-700',
  }[variant]
  const s = { sm: 'px-3 py-1.5 text-xs', md: 'px-4 py-2 text-sm', lg: 'px-5 py-2.5 text-sm' }[size]
  return (
    <button type={type} onClick={onClick} disabled={disabled}
      className={`rounded-xl font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5 justify-center ${v} ${s} ${className}`}>
      {children}
    </button>
  )
}

export function Field({ label, children, required }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-primary/70 mb-1">{label}{required && <span className="text-red-500"> *</span>}</span>
      {children}
    </label>
  )
}

const inputCls = 'w-full rounded-xl border border-primary/15 bg-white px-3 py-2 text-sm outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15 transition'

export function Input(props) { return <input {...props} className={`${inputCls} ${props.className || ''}`} /> }
export function Textarea(props) { return <textarea rows={props.rows || 3} {...props} className={`${inputCls} ${props.className || ''}`} /> }
export function Select({ children, ...props }) { return <select {...props} className={`${inputCls} ${props.className || ''}`}>{children}</select> }

export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-primary/30 backdrop-blur-sm p-4" onClick={onClose}>
      <div className={`bg-[rgb(var(--color-bg))] rounded-2xl shadow-2xl w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[88vh] overflow-y-auto`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-primary/10 sticky top-0 bg-[rgb(var(--color-bg))] rounded-t-2xl z-10">
          <h3 className="font-display font-bold text-primary">{title}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-primary/8 text-primary/60"><X size={18} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

const BADGE = {
  'مؤكد': 'bg-sky-50 text-sky-700', 'وصل': 'bg-emerald-50 text-emerald-700', 'ملغي': 'bg-red-50 text-red-600',
  'جديد': 'bg-sky-50 text-sky-700', 'جاري': 'bg-amber-50 text-amber-700', 'تم': 'bg-emerald-50 text-emerald-700',
  'مدفوع': 'bg-emerald-50 text-emerald-700', 'غير مدفوع': 'bg-red-50 text-red-600',
  'مدفوعة': 'bg-emerald-50 text-emerald-700', 'غير مدفوعة': 'bg-red-50 text-red-600', 'مدفوعة جزئياً': 'bg-amber-50 text-amber-700', 'مدفوع جزئياً': 'bg-amber-50 text-amber-700',
  'معتمدة': 'bg-emerald-50 text-emerald-700', 'قيد الانتظار': 'bg-amber-50 text-amber-700', 'مرفوضة': 'bg-red-50 text-red-600',
  'تم الطلب': 'bg-slate-100 text-slate-600', 'مع الفني': 'bg-sky-50 text-sky-700',
  'جاري التنفيذ': 'bg-amber-50 text-amber-700', 'النتيجة جاهزة': 'bg-violet-50 text-violet-700',
  'تمت الطباعة': 'bg-indigo-50 text-indigo-700', 'تم التسليم للمريض': 'bg-emerald-50 text-emerald-700',
  'جديدة': 'bg-sky-50 text-sky-700', 'مقروءة': 'bg-slate-100 text-slate-500',
}

export function Badge({ children }) {
  return <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${BADGE[children] || 'bg-slate-100 text-slate-600'}`}>{children}</span>
}

export function Empty({ text = 'لا توجد بيانات بعد' }) {
  return <div className="py-12 text-center text-sm text-primary/40 font-semibold">{text}</div>
}

export function Spinner() {
  return <div className="py-12 grid place-items-center text-primary"><Loader2 className="animate-spin" size={26} /></div>
}

export function Th({ children }) { return <th className="px-3 py-2.5 text-start text-[11px] font-bold text-primary/60 whitespace-nowrap">{children}</th> }
export function Td({ children, className = '' }) { return <td className={`px-3 py-2.5 text-sm align-middle ${className}`}>{children}</td> }

export function TableWrap({ children }) {
  return <div className="overflow-x-auto"><table className="w-full border-collapse">{children}</table></div>
}

export function money(n) { return fmtMoney(n) }

export function useAsync(fn, deps) {
  const [state, setState] = useState({ loading: true, data: null, error: null })
  useEffect(() => {
    let alive = true
    setState({ loading: true, data: null, error: null })
    fn().then((data) => alive && setState({ loading: false, data, error: null }))
      .catch((error) => alive && setState({ loading: false, data: null, error }))
    return () => { alive = false }
  }, deps) // eslint-disable-line
  return state
}
