import { useEffect, useMemo, useState } from 'react'
import { Plus, Check, Printer, FilePlus2 } from 'lucide-react'
import { db } from '../../lib/api'
import { vatPct } from '../../lib/settings'
import { CLINIC } from '../../data/clinic'
import { Card, Btn, Badge, Empty, Spinner, Modal, Field, Input, Select, TableWrap, Th, Td, money } from '../ui'

export default function InvoicesTab() {
  const [rows, setRows] = useState(null)
  const [visits, setVisits] = useState([])
  const [showNew, setShowNew] = useState(false)
  const [showDirect, setShowDirect] = useState(false)
  const [view, setView] = useState(null)
  const [filter, setFilter] = useState('الكل')

  const load = () => {
    db.list('invoices').then((r) => setRows(r.sort((a, b) => b.id.localeCompare(a.id)))).catch(() => setRows([]))
    db.list('visits').then(setVisits).catch(() => {})
  }
  useEffect(() => { load() }, [])

  const filtered = useMemo(() => (rows || []).filter((i) => filter === 'الكل' || i.status === filter || i.kind === filter), [rows, filter])

  if (!rows) return <Spinner />
  const uninvoiced = visits.filter((v) => !rows.some((i) => i.visitId === v.visitId))
  const totals = {
    paid: filtered.filter((i) => i.status === 'مدفوعة').reduce((s, i) => s + i.total, 0),
    open: filtered.filter((i) => i.status !== 'مدفوعة').reduce((s, i) => s + i.total, 0),
  }

  async function pay(inv) {
    await db.update('invoices', inv.id, { status: 'مدفوعة' })
    const v = visits.find((x) => x.visitId === inv.visitId)
    if (v) await db.update('visits', v.visitId, { status: 'مدفوع' }).catch(() => {})
    load()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">الفواتير <span className="text-sm text-primary/50">({rows.length})</span></h2>
        <div className="flex gap-2 items-center flex-wrap">
          {['الكل', 'مدفوعة', 'غير مدفوعة', 'نقدي', 'تأمين'].map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${filter === f ? 'bg-primary text-white' : 'bg-primary/6 text-primary/70 hover:bg-primary/12'}`}>{f}</button>
          ))}
          <Btn onClick={() => setShowNew(true)} disabled={uninvoiced.length === 0}><Plus size={15} /> فاتورة من زيارة</Btn>
          <Btn variant="secondary" onClick={() => setShowDirect(true)}><FilePlus2 size={15} /> فاتورة بدون زيارة</Btn>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 max-w-md">
        <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">محصل (مدفوعة)</div><div className="font-display font-bold text-emerald-700 text-lg">{money(totals.paid)}</div></Card>
        <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">مستحق (غير مدفوعة)</div><div className="font-display font-bold text-red-600 text-lg">{money(totals.open)}</div></Card>
      </div>

      <Card>
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>الفاتورة</Th><Th>التاريخ</Th><Th>المريض</Th><Th>الزيارة</Th><Th>النوع</Th><Th>الإجمالي (شامل الضريبة)</Th><Th>الحالة</Th><Th></Th>
          </tr></thead>
          <tbody>
            {filtered.map((i) => (
              <tr key={i.id} className="border-b border-primary/5 hover:bg-primary/2">
                <Td className="font-mono text-xs">{i.id}</Td>
                <Td>{i.date}</Td>
                <Td className="font-bold">{i.patientName}</Td>
                <Td className="font-mono text-xs">{i.visitId || <span className="font-sans text-primary/40">مباشرة</span>}</Td>
                <Td>{i.kind}{i.insurer ? ` — ${i.insurer}` : ''}</Td>
                <Td className="font-bold">{money(i.total)}</Td>
                <Td><Badge>{i.status}</Badge></Td>
                <Td>
                  <div className="flex gap-1">
                    <Btn size="sm" variant="ghost" onClick={() => setView(i)}><Printer size={13} /></Btn>
                    {i.status !== 'مدفوعة' && <Btn size="sm" variant="success" onClick={() => pay(i)}><Check size={13} /> تحصيل</Btn>}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        {filtered.length === 0 && <Empty />}
      </Card>

      {showNew && (
        <Modal title="إنشاء فاتورة من زيارة" onClose={() => setShowNew(false)}>
          {uninvoiced.length === 0 ? <Empty text="كل الزيارات لها فواتير" /> : (
            <div className="space-y-2">
              {uninvoiced.map((v) => (
                <button key={v.visitId} onClick={async () => { await db.action('invoice-from-visit', { visitId: v.visitId }); setShowNew(false); load() }}
                  className="w-full text-start rounded-xl border border-primary/10 hover:border-primary/40 px-4 py-3 transition">
                  <div className="font-bold text-sm">{v.patientName} — {v.specialty}</div>
                  <div className="text-xs text-primary/50">{v.visitId} · {v.date} · {money(v.amount)} · {v.payment}{v.insurer ? ` (${v.insurer})` : ''}</div>
                </button>
              ))}
            </div>
          )}
        </Modal>
      )}

      {showDirect && <DirectInvoice onClose={() => setShowDirect(false)} onSaved={() => { setShowDirect(false); load() }} />}
      {view && <InvoiceView inv={view} onClose={() => setView(null)} />}
    </div>
  )
}

function DirectInvoice({ onClose, onSaved }) {
  const [patients, setPatients] = useState([])
  const [insurers, setInsurers] = useState([])
  const [mrn, setMrn] = useState('')
  const [kind, setKind] = useState('نقدي')
  const [insurer, setInsurer] = useState('')
  const [lines, setLines] = useState([{ label: '', qty: 1, price: '' }])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    db.list('patients').then((r) => { setPatients(r.sort((a, b) => a.name.localeCompare(b.name, 'ar'))); setMrn((r[0] || {}).mrn || '') }).catch(() => {})
    db.list('insurers').then(setInsurers).catch(() => {})
  }, [])

  const setLine = (i, k, v) => {
    const next = [...lines]
    next[i] = { ...next[i], [k]: v }
    setLines(next)
  }
  const subtotal = lines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.price) || 0), 0)
  const vat = Math.round(subtotal * vatPct() / 100)

  async function save() {
    setError('')
    const clean = lines.filter((l) => l.label.trim() && Number(l.price) > 0)
    if (!mrn) { setError('اختر المريض'); return }
    if (!clean.length) { setError('أضف بنداً واحداً على الأقل بسعر صحيح'); return }
    setBusy(true)
    try {
      await db.action('invoice-direct', { mrn, kind, insurer: kind === 'تأمين' ? insurer : undefined, lines: clean })
      onSaved()
    } catch (e) { setError(e.message); setBusy(false) }
  }

  return (
    <Modal title="فاتورة بدون زيارة (خدمة مباشرة)" onClose={onClose} wide>
      <div className="space-y-3">
        <p className="text-xs text-primary/60">للخدمات اللي بتتباع من غير كشف: تحاليل أو أشعة أو أدوية أو خدمات مباشرة للمريض.</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="المريض" required>
            <Select value={mrn} onChange={(e) => setMrn(e.target.value)}>
              {patients.map((p) => <option key={p.mrn} value={p.mrn}>{p.name} — {p.mrn}</option>)}
            </Select>
          </Field>
          <Field label="طريقة الدفع">
            <Select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option>نقدي</option>
              <option>تأمين</option>
            </Select>
          </Field>
        </div>
        {kind === 'تأمين' && (
          <Field label="شركة التأمين">
            <Select value={insurer} onChange={(e) => setInsurer(e.target.value)}>
              <option value="">— اختر —</option>
              {insurers.map((i) => <option key={i.code} value={i.name}>{i.name}</option>)}
            </Select>
          </Field>
        )}
        <div className="space-y-2">
          <div className="grid grid-cols-[1fr_70px_110px_36px] gap-2 text-[11px] font-bold text-primary/60 px-1">
            <span>البيان</span><span>كمية</span><span>سعر</span><span></span>
          </div>
          {lines.map((l, i) => (
            <div key={i} className="grid grid-cols-[1fr_70px_110px_36px] gap-2 items-center">
              <Input value={l.label} onChange={(e) => setLine(i, 'label', e.target.value)} placeholder="مثال: صورة دم كاملة CBC (تحليل)" />
              <Input type="number" min="1" value={l.qty} onChange={(e) => setLine(i, 'qty', e.target.value)} dir="ltr" />
              <Input type="number" min="0" value={l.price} onChange={(e) => setLine(i, 'price', e.target.value)} dir="ltr" placeholder="0" />
              <button onClick={() => setLines(lines.filter((_, j) => j !== i))} className="text-red-500 hover:bg-red-50 rounded-lg p-1.5 text-lg leading-none">×</button>
            </div>
          ))}
          <Btn size="sm" variant="ghost" onClick={() => setLines([...lines, { label: '', qty: 1, price: '' }])}><Plus size={13} /> إضافة بند</Btn>
        </div>
        <div className="space-y-1 border-t border-primary/10 pt-2 text-sm">
          <div className="flex justify-between"><span>الإجمالي قبل الضريبة</span><span>{money(subtotal)}</span></div>
          <div className="flex justify-between"><span>ضريبة ق.م ({vatPct()}%)</span><span>{money(vat)}</span></div>
          <div className="flex justify-between font-display font-bold text-primary text-base"><span>الإجمالي المستحق</span><span>{money(subtotal + vat)}</span></div>
        </div>
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="flex gap-2 pt-1">
          <Btn onClick={save} disabled={busy} className="flex-1">إنشاء الفاتورة</Btn>
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}

function InvoiceView({ inv, onClose }) {
  return (
    <Modal title={`فاتورة ${inv.id}`} onClose={onClose}>
      <div className="space-y-3 text-sm">
        <div className="flex justify-between text-primary/70">
          <span>{CLINIC.name}</span><span dir="ltr">{inv.date}</span>
        </div>
        <div className="bg-primary/4 rounded-xl p-3">
          <b>{inv.patientName}</b> ({inv.mrn}) — {inv.visitId ? `زيارة ${inv.visitId}` : 'فاتورة مباشرة بدون زيارة'}
          <div className="text-xs text-primary/60 mt-0.5">{inv.kind}{inv.insurer ? ` — ${inv.insurer}` : ''}</div>
        </div>
        <table className="w-full">
          <thead><tr className="text-[11px] text-primary/50 border-b border-primary/10">
            <th className="text-start py-1.5">البيان</th><th className="text-start">كمية</th><th className="text-start">سعر</th><th className="text-start">قيمة</th>
          </tr></thead>
          <tbody>
            {(inv.lines || []).map((l, i) => (
              <tr key={i} className="border-b border-primary/5">
                <Td>{l.label}</Td><Td>{l.qty}</Td><Td>{money(l.price)}</Td><Td>{money(l.qty * l.price)}</Td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="space-y-1 text-sm border-t border-primary/10 pt-2">
          <Row k="الإجمالي قبل الضريبة" v={money(inv.subtotal)} />
          <Row k={`ضريبة القيمة المضافة (${vatPct()}%)`} v={money(inv.vat)} />
          <Row k="الإجمالي المستحق" v={money(inv.total)} bold />
        </div>
        <div className="flex items-center justify-between pt-2">
          <Badge>{inv.status}</Badge>
          <Btn variant="secondary" onClick={() => window.print()}><Printer size={14} /> طباعة</Btn>
        </div>
      </div>
    </Modal>
  )
}

function Row({ k, v, bold }) {
  return <div className={`flex justify-between ${bold ? 'font-display font-bold text-primary text-base' : ''}`}><span>{k}</span><span>{v}</span></div>
}
