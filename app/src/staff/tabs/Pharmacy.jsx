import { useEffect, useState } from 'react'
import { Plus, Pencil, MinusCircle, AlertTriangle } from 'lucide-react'
import { db } from '../../lib/api'
import ListToolbar, { applyFilters } from '../ListToolbar'
import { Upload } from 'lucide-react'
import { Card, Btn, Empty, Spinner, Modal, Field, Input, Select, TableWrap, Th, Td, money } from '../ui'
import { can } from '../../lib/session'

const LOW = 10
const EMPTY_FORM = { name: '', category: 'أدوية', price: '', qty: '', expiry: '', barcode: '', sku: '' }

// قارئ CSV بسيط يدعم علامات التنصيص — يستورد أصناف المخزون من ملف Excel محفوظ كـ CSV
function parseCsvText(text) {
  const rows = []
  let row = [], cur = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(cur); cur = '' }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = '' }
    else if (c !== '\r') cur += c
  }
  if (cur || row.length) { row.push(cur); rows.push(row) }
  return rows.filter((r) => r.some((x) => String(x).trim()))
}

const SHEET_KEYS = {
  'الكود': 'sku', 'كود': 'sku', 'sku': 'sku', 'code': 'sku',
  'الصنف': 'name', 'الاسم': 'name', 'اسم الصنف': 'name', 'name': 'name', 'item': 'name',
  'الباركود': 'barcode', 'باركود': 'barcode', 'barcode': 'barcode',
  'الفئة': 'category', 'التصنيف': 'category', 'category': 'category',
  'السعر': 'price', 'سعر': 'price', 'price': 'price',
  'الرصيد': 'qty', 'الكمية': 'qty', 'qty': 'qty', 'quantity': 'qty',
  'الصلاحية': 'expiry', 'تاريخ الصلاحية': 'expiry', 'expiry': 'expiry',
}

export function parseSheet(text) {
  const rows = parseCsvText(String(text || '').replace(/^\uFEFF/, ''))
  if (!rows.length) return []
  const head = rows[0].map((h) => String(h).trim().toLowerCase())
  const mapped = head.map((h) => SHEET_KEYS[h] || SHEET_KEYS[String(h).trim()] || null)
  const hasHeader = mapped.filter(Boolean).length >= 3
  const body = hasHeader ? rows.slice(1) : rows
  const cols = hasHeader ? mapped : ['sku', 'name', 'barcode', 'category', 'price', 'qty', 'expiry']
  const out = []
  for (const r of body) {
    const item = { category: 'أدوية', price: 0, qty: 0 }
    cols.forEach((key, i) => {
      if (!key) return
      const v = String(r[i] === undefined ? '' : r[i]).trim()
      if (key === 'price' || key === 'qty') item[key] = Number(v.replace(/[^0-9.\-]/g, '')) || 0
      else if (key === 'expiry') item.expiry = v
      else item[key] = v
    })
    if (!item.name) continue
    out.push(item)
  }
  return out
}

const CATS = ['أدوية', 'مستلزمات', 'تنفس', 'مضادات حيوية', 'مسكنات', 'أخرى']

export default function PharmacyTab() {
  const [rows, setRows] = useState(null)
  const [edit, setEdit] = useState(null)
  const [dispense, setDispense] = useState(null)
  const [qty, setQty] = useState(1)
  const [q, setQ] = useState('')
  const [importRows, setImportRows] = useState(null)
  const [importMsg, setImportMsg] = useState('')
  const [importBusy, setImportBusy] = useState(false)
  const [f, setF] = useState({})
  const [error, setError] = useState('')

  const load = () => db.list('pharmacy').then((r) => setRows(r.sort((a, b) => a.sku.localeCompare(b.sku)))).catch(() => setRows([]))
  useEffect(() => { load() }, [])

  if (!rows) return <Spinner />
  const low = rows.filter((p) => p.qty <= LOW)

  async function doDispense() {
    setError('')
    try {
      await db.action('dispense', { sku: dispense.sku, qty })
      setDispense(null); setQty(1); load()
    } catch (e) { setError(e.message) }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">الصيدلية والمخزون <span className="text-sm text-primary/50">({rows.length} صنف)</span></h2>
        <div className="flex gap-2 items-center">
          <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-primary/15 bg-white px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/5">
            <Upload size={15} /> استيراد من Excel
            <input type="file" accept=".csv,.txt" className="hidden" onChange={async (e) => {
              const f = e.target.files && e.target.files[0]
              if (!f) return
              const text = await f.text()
              setImportRows(parseSheet(text))
              setImportMsg('')
              e.target.value = ''
            }} />
          </label>
          {can('add','pharmacy') && (<Btn onClick={() => setEdit('new')}><Plus size={15} /> صنف جديد</Btn>)}
        </div>
      </div>

      {low.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-sm text-amber-800 flex items-center gap-2">
          <AlertTriangle size={16} /> مخزون منخفض: {low.map((p) => `${p.name} (${p.qty})`).join('، ')}
        </div>
      )}

      <ListToolbar
        page="pharmacy"
        q={q} setQ={setQ} placeholder="ابحث بالصنف أو الكود أو الباركود"
        filters={[{ key: 'category', options: [...new Set(rows.map((p) => p.category).filter(Boolean))] }]}
        value={f} onChange={(k, v) => (k ? setF({ ...f, [k]: v }) : setF({}))}
        exportName={`pharmacy-${new Date().toISOString().slice(0, 10)}`} exportTitle="الصيدلية"
        exportHeaders={['الكود', 'الصنف', 'الفئة', 'الباركود', 'الرصيد', 'السعر', 'الصلاحية']}
        exportRows={applyFilters(rows, q, f, (p) => `${p.sku || ''} ${p.name || ''} ${p.barcode || ''} ${p.category || ''}`).map((p) => [p.sku, p.name, p.category || '', p.barcode || '', p.qty, p.price, p.expiry || ''])}
      />

      {importMsg && <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 text-sm text-emerald-800 font-semibold">{importMsg}</div>}

      {importRows && (
        <Modal title="استيراد أصناف من Excel / CSV" onClose={() => setImportRows(null)} wide>
          <div className="space-y-3">
            <p className="text-xs text-primary/60 leading-relaxed">
              الأعمدة المقروءة: الكود، اسم الصنف، الباركود، الفئة، السعر، الرصيد، تاريخ الصلاحية. الملف يكون CSV (يُصدَّر من Excel: حفظ باسم → CSV).
              عدد الصفوف الجاهزة للاستيراد: <b>{importRows.length}</b>
            </p>
            <div className="max-h-64 overflow-auto">
              <TableWrap>
                <thead><tr className="border-b border-primary/10 bg-primary/3"><Th>الكود</Th><Th>الصنف</Th><Th>الباركود</Th><Th>الفئة</Th><Th>السعر</Th><Th>الرصيد</Th><Th>الصلاحية</Th></tr></thead>
                <tbody>
                  {importRows.slice(0, 40).map((r, i) => (
                    <tr key={i} className="border-b border-primary/5"><Td className="font-mono text-xs">{r.sku || "—"}</Td><Td className="font-bold">{r.name}</Td><Td className="font-mono text-xs" dir="ltr">{r.barcode || "—"}</Td><Td>{r.category || "أدوية"}</Td><Td>{r.price}</Td><Td>{r.qty}</Td><Td>{r.expiry || "—"}</Td></tr>
                  ))}
                </tbody>
              </TableWrap>
            </div>
            <div className="flex gap-2">
              <Btn className="flex-1" disabled={importBusy || !importRows.length} onClick={async () => {
                setImportBusy(true)
                let ok = 0, fail = 0
                for (const r of importRows) {
                  try { await db.insert('pharmacy', r); ok++ } catch (e) { fail++ }
                }
                setImportBusy(false); setImportRows(null)
                setImportMsg(`تم استيراد ${ok} صنف${fail ? ` — فشل ${fail}` : ""}`)
                load()
              }}>{importBusy ? "جاري الاستيراد…" : `استيراد ${importRows.length} صنف`}</Btn>
              <Btn variant="ghost" onClick={() => setImportRows(null)}>إلغاء</Btn>
            </div>
          </div>
        </Modal>
      )}

      <Card>
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>الكود</Th><Th>الصنف</Th><Th>الباركود</Th><Th>الفئة</Th><Th>السعر</Th><Th>الرصيد</Th><Th>الصلاحية</Th><Th></Th>
          </tr></thead>
          <tbody>
            {applyFilters(rows, q, f, (p) => `${p.sku || ''} ${p.name || ''} ${p.barcode || ''} ${p.category || ''}`).map((p) => (
              <tr key={p.sku} className={`border-b border-primary/5 hover:bg-primary/2 ${p.qty <= LOW ? 'bg-amber-50/40' : ''}`}>
                <Td className="font-mono text-xs">{p.sku}</Td>
                <Td className="font-bold">{p.name}</Td>
                <Td className="font-mono text-[11px]" dir="ltr">{p.barcode || "—"}</Td>
                <Td>{p.category}</Td>
                <Td>{money(p.price)}</Td>
                <Td><span className={`font-bold ${p.qty <= LOW ? 'text-amber-700' : ''}`}>{p.qty}</span></Td>
                <Td dir="ltr" className="text-start">{p.expiry || '—'}</Td>
                <Td>
                  <div className="flex gap-1">
                    {can('edit','pharmacy') && (<Btn size="sm" variant="secondary" onClick={() => { setDispense(p); setQty(1); setError('') }}><MinusCircle size={13} /> صرف</Btn>)}
                    {can('edit','pharmacy') && (<Btn size="sm" variant="ghost" onClick={() => setEdit(p)}><Pencil size={13} /></Btn>)}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        {rows.length === 0 && <Empty />}
      </Card>

      {dispense && (
        <Modal title={`صرف — ${dispense.name}`} onClose={() => setDispense(null)}>
          <div className="space-y-3">
            <p className="text-sm text-primary/70">الرصيد الحالي: <b>{dispense.qty}</b> · السعر: <b>{money(dispense.price)}</b></p>
            <Field label="الكمية المصروفة"><Input type="number" min="1" max={dispense.qty} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} dir="ltr" /></Field>
            {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
            <div className="flex gap-2">
              {can('edit','pharmacy') && (<Btn onClick={doDispense} className="flex-1">تأكيد الصرف (يخصم من المخزون)</Btn>)}
              <Btn variant="ghost" onClick={() => setDispense(null)}>إلغاء</Btn>
            </div>
          </div>
        </Modal>
      )}

      {edit && <ItemForm row={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load() }} />}
    </div>
  )
}

function ItemForm({ row, onClose, onSaved }) {
  const [form, setForm] = useState(row ? { ...EMPTY_FORM, ...row } : EMPTY_FORM)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function save() {
    setError('')
    if (!form.name.trim() || !form.price) { setError('الاسم والسعر مطلوبان'); return }
    setBusy(true)
    try {
      const payload = { ...form, price: Number(form.price), qty: Number(form.qty) || 0 }
      if (row) await db.update('pharmacy', row.sku, payload)
      else await db.insert('pharmacy', payload)
      onSaved()
    } catch (e) { setError(e.message); setBusy(false) }
  }

  return (
    <Modal title={row ? `تعديل ${row.name}` : 'صنف جديد'} onClose={onClose}>
      <div className="space-y-3">
        <Field label="اسم الصنف" required><Input value={form.name} onChange={set('name')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="الفئة"><Select value={form.category} onChange={set('category')}>{CATS.map((c) => <option key={c}>{c}</option>)}</Select></Field>
          <Field label="السعر (ج.م)" required><Input type="number" min="0" value={form.price} onChange={set('price')} dir="ltr" /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="الباركود (إدخال يدوي أو ماسح)"><Input value={form.barcode || ''} onChange={set('barcode')} dir="ltr" placeholder="مثال: 6281000123456" /></Field>
          <Field label="كود الصنف (SKU)"><Input value={form.sku || ''} onChange={set('sku')} dir="ltr" placeholder="يُولَّد تلقائياً لو فارغ" /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="الرصيد"><Input type="number" min="0" value={form.qty} onChange={set('qty')} dir="ltr" /></Field>
          <Field label="تاريخ الصلاحية"><Input type="date" value={form.expiry || ''} onChange={set('expiry')} dir="ltr" /></Field>
        </div>
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="flex gap-2 pt-1">
          {can('edit','pharmacy') && (<Btn onClick={save} disabled={busy} className="flex-1">حفظ</Btn>)}
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}
