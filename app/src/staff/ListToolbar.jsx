// شريط بحث وفلاتر موحّد لكل صفحات القوائم: بحث + فلاتر منسدلة + مقترحات سريعة + تصدير Excel/PDF
import { Filter, Printer, Search, X } from 'lucide-react'
import { Download } from 'lucide-react'
import { Btn, Input, Select } from './ui'
import { clinic } from '../lib/clinic'
import { exportCsv, exportPdf } from '../lib/export'
import { can } from '../lib/session'

export default function ListToolbar({
  q, setQ, placeholder = 'ابحث…',
  filters = [], value = {}, onChange = () => {},
  chips = [], extra,
  exportName, exportTitle, exportHeaders, exportRows, page,
}) {
  const canExport = !page || can('export', page)
  const canPrint = !page || can('print', page)
  const activeKeys = Object.keys(value).filter((k) => value[k] && value[k] !== 'الكل')
  return (
    <div className="rounded-2xl border border-primary/10 bg-white p-2.5 flex flex-wrap items-center gap-2">
      <div className="relative flex-1 min-w-[190px]">
        <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3 text-primary/40" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="ps-8" />
      </div>
      {filters.map((f) => (
        <Select key={f.key} value={value[f.key] || 'الكل'} onChange={(e) => onChange(f.key, e.target.value)} className="w-auto min-w-[125px]">
          <option>الكل</option>
          {f.options.map((o) => <option key={o}>{o}</option>)}
        </Select>
      ))}
      {chips.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] text-primary/40 font-bold flex items-center gap-1"><Filter size={11} /> مقترحات:</span>
          {chips.map((c, i) => (
            <button key={i} onClick={c.onClick}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold transition ${c.active ? 'bg-primary text-white' : 'bg-primary/6 text-primary/70 hover:bg-primary/12'}`}>{c.label}</button>
          ))}
        </div>
      )}
      {extra}
      {activeKeys.length > 0 && (
        <button onClick={() => onChange(null, null)} className="text-[11px] text-primary/50 hover:text-primary flex items-center gap-1"><X size={12} /> مسح الفلاتر</button>
      )}
      {exportRows && (canExport || canPrint) && (
        <div className="flex gap-1.5 ms-auto">
          <Btn size="sm" variant="ghost" onClick={() => exportCsv(exportName || 'export', exportHeaders || [], exportRows)}><Download size={13} /> Excel</Btn>
          <Btn size="sm" variant="ghost" onClick={() => exportPdf(exportTitle || 'تقرير', exportHeaders || [], exportRows, clinic(), new Date().toISOString().slice(0, 10))}><Printer size={13} /> PDF</Btn>
        </div>
      )}
    </div>
  )
}

// فلترة موحّدة: نص + قيم الفلاتر
export function applyFilters(rows, q, value, textOf) {
  const s = (q || '').trim()
  return (rows || []).filter((r) => {
    if (s && !textOf(r).includes(s)) return false
    for (const [k, v] of Object.entries(value || {})) {
      if (!v || v === 'الكل') continue
      if (String(r[k] === undefined || r[k] === null ? '' : r[k]) !== String(v)) return false
    }
    return true
  })
}
