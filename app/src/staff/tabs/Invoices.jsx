import { useEffect, useMemo, useState } from 'react'
import { Plus, Check, Printer, FilePlus2, Banknote, CreditCard, ShieldCheck } from 'lucide-react'
import { db } from '../../lib/api'
import { vatPct } from '../../lib/settings'
import { CLINIC } from '../../data/clinic'
import QRCode from 'qrcode'

const INSURER_COVERAGE = { 'التعاونية': 80, 'بوبا العربية': 80, 'ميدغلف': 75, 'الراجحي تكافل': 80, 'ملاذ': 70 }
const covFor = (ins) => INSURER_COVERAGE[ins] || 80
import { clinic } from '../../lib/clinic'
import ListToolbar, { applyFilters } from '../ListToolbar'
import { printInvoiceWithQR } from '../../lib/print'
import PatientPicker from '../PatientPicker'
import AllocateModal from '../AllocateModal'
import { Card, Btn, Badge, Empty, Spinner, Modal, Field, Input, Select, TableWrap, Th, Td, money } from '../ui'
import { can } from '../../lib/session'

export default function InvoicesTab() {
  const [rows, setRows] = useState(null)
  const [visits, setVisits] = useState([])
  const [showNew, setShowNew] = useState(false)
  const [showDirect, setShowDirect] = useState(false)
  const [view, setView] = useState(null)
  const [paying, setPaying] = useState(null)
  const [showAlloc, setShowAlloc] = useState(false)
  const [filter, setFilter] = useState('الكل')
  const [q, setQ] = useState('')

  const load = () => {
    db.list('invoices').then((r) => setRows(r.sort((a, b) => b.id.localeCompare(a.id)))).catch(() => setRows([]))
    db.list('visits').then(setVisits).catch(() => {})
  }
  useEffect(() => { load() }, [])

  const filtered = useMemo(() => applyFilters(
    (rows || []).filter((i) => filter === 'الكل' || i.status === filter || i.kind === filter),
    q, {}, (i) => `${i.id} ${i.patientName || ''} ${i.mrn || ''} ${i.visitId || ''} ${i.insurer || ''} ${i.kind || ''}`,
  ), [rows, filter, q])

  if (!rows) return <Spinner />
  const uninvoiced = visits.filter((v) => !rows.some((i) => i.visitId === v.visitId))
  const owedOf = (i) => (i.insurer && i.insurer !== 'نقدي')
    ? (Number(i.patientShare) || (Number(i.total) - Math.round(Number(i.total) * (i.coveragePct || covFor(i.insurer))) / 100)) : Number(i.total)
  const totals = {
    paid: filtered.filter((i) => i.status === 'مدفوعة').reduce((s, i) => s + i.total, 0)
      + filtered.filter((i) => i.status === 'مدفوعة جزئياً').reduce((s, i) => s + (Number(i.paidAmount) || 0), 0),
    open: filtered.filter((i) => i.status !== 'مدفوعة').reduce((s, i) => s + (i.status === 'مدفوعة جزئياً' ? Math.max(0, owedOf(i) - (Number(i.paidAmount) || 0)) : i.total), 0),
  }

  async function onPaid(inv) {
    const v = visits.find((x) => x.visitId === inv.visitId)
    if (v) await db.update('visits', v.visitId, { status: 'مدفوع' }).catch(() => {})
    setPaying(null)
    load()
    setView(inv)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">الفواتير <span className="text-sm text-primary/50">({rows.length})</span></h2>
        <div className="flex gap-2 items-center flex-wrap">
          {['الكل', 'مدفوعة', 'مدفوعة جزئياً', 'غير مدفوعة', 'نقدي', 'تأمين'].map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${filter === f ? 'bg-primary text-white' : 'bg-primary/6 text-primary/70 hover:bg-primary/12'}`}>{f}</button>
          ))}
          {can('pay','invoices') && <Btn variant="success" onClick={() => setShowAlloc(true)}><Banknote size={15} /> تحصيل على الحساب</Btn>}
          {can('add','invoices') && <Btn onClick={() => setShowNew(true)} disabled={uninvoiced.length === 0}><Plus size={15} /> فاتورة من زيارة</Btn>}
          {can('add','invoices') && <Btn variant="secondary" onClick={() => setShowDirect(true)}><FilePlus2 size={15} /> فاتورة بدون زيارة</Btn>}
        </div>
      </div>

      <ListToolbar
        page="invoices"
        q={q} setQ={setQ} placeholder="ابحث برقم الفاتورة أو اسم المريض أو رقم الملف"
        chips={['الكل', 'مدفوعة', 'مدفوعة جزئياً', 'غير مدفوعة', 'نقدي', 'تأمين'].map((f) => ({ label: f, active: filter === f, onClick: () => setFilter(f) }))}
        exportName={`invoices-${new Date().toISOString().slice(0, 10)}`} exportTitle="قائمة الفواتير"
        exportHeaders={['الفاتورة', 'التاريخ', 'المريض', 'رقم الملف', 'النوع', 'الإجمالي', 'الحالة']}
        exportRows={filtered.map((i) => [i.id, i.date, i.patientName, i.mrn, i.kind + (i.insurer && i.insurer !== 'نقدي' ? ' — ' + i.insurer : ''), i.total, i.status])}
      />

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
              <tr key={i.id} onClick={() => setView(i)} className="border-b border-primary/5 hover:bg-primary/2 cursor-pointer" title="اضغط لعرض الفاتورة">
                <Td className="font-mono text-xs">{i.id}</Td>
                <Td>{i.date}</Td>
                <Td className="font-bold">{i.patientName}</Td>
                <Td className="font-mono text-xs">{i.visitId || <span className="font-sans text-primary/40">مباشرة</span>}</Td>
                <Td>{i.kind}{i.insurer ? ` — ${i.insurer}` : ''}</Td>
                <Td>
                  <div className="font-bold">{money(i.total)}</div>
                  {!!(i.insurer && i.insurer !== 'نقدي') && (
                    <div className="text-[10px] text-sky-700 mt-0.5">تأمين {money(Number(i.insurerShare) || Math.round(Number(i.total) * (i.coveragePct || covFor(i.insurer))) / 100)} + مريض {money(Number(i.patientShare) || (Number(i.total) - Math.round(Number(i.total) * (i.coveragePct || covFor(i.insurer))) / 100))}</div>
                  )}
                </Td>
                <Td><Badge>{i.status}</Badge>{i.status === 'مدفوعة جزئياً' && <div className="text-[10px] text-amber-700 mt-0.5">مسدد {money(i.paidAmount)} · متبقي {money(Math.max(0, owedOf(i) - (Number(i.paidAmount) || 0)))}</div>}{i.status === 'مدفوعة' && <div className="text-[10px] text-primary/50 mt-0.5">{i.payMethod === 'بنكي' ? `بطاقة ${i.cardBrand || ''} ****${i.cardLast4 || ''}` : 'نقدي'}</div>}</Td>
                <Td>
                  <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                    {can('print','invoices') && (<Btn size="sm" variant="ghost" onClick={() => setView(i)}><Printer size={13} /></Btn>)}
                    {i.status !== 'مدفوعة' && can('pay', 'invoices') && <Btn size="sm" variant="success" onClick={() => setPaying(i)}><Check size={13} /> تحصيل</Btn>}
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
      {showAlloc && <AllocateModal kind="patient" onClose={() => setShowAlloc(false)} onDone={load} />}
      {paying && <PayModal inv={paying} onClose={() => setPaying(null)} onPaid={onPaid} />}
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
        <PatientPicker value={mrn} onPick={(p) => setMrn(p ? p.mrn : '')} />
        <div className="grid grid-cols-2 gap-3">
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
          {can('add','invoices') && (<Btn onClick={save} disabled={busy} className="flex-1">إنشاء الفاتورة</Btn>)}
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}

export function InvoiceView({ inv, onClose }) {
  const [qr, setQr] = useState('')
  useEffect(() => {
    const ts = new Date(inv.paidAt || inv.date || Date.now()).toISOString()
    const payload = zatcaTLV({ seller: clinic().name, vatNo: CLINIC.vatNo, ts, total: Number(inv.total || 0).toFixed(2), vat: Number(inv.vat || 0).toFixed(2) })
    QRCode.toDataURL(payload, { width: 220, margin: 1 }).then(setQr).catch(() => setQr(''))
  }, [inv.id])
  return (
    <Modal title={`فاتورة ${inv.id}`} onClose={onClose}>
      <div className="space-y-3 text-sm">
        <div className="flex justify-between text-primary/70">
          <span>{clinic().name}</span><span dir="ltr">{inv.date}</span>
        </div>
        <div className="bg-primary/4 rounded-xl p-3">
          <b>{inv.patientName}</b> ({inv.mrn}) — {inv.visitId ? `زيارة ${inv.visitId}` : 'فاتورة مباشرة بدون زيارة'}
          <div className="text-xs text-primary/60 mt-0.5">{inv.kind}{inv.insurer ? ` — ${inv.insurer}` : ''}</div>
        </div>
        {!!(inv.insurer && inv.insurer !== 'نقدي') && (
          <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm space-y-1">
            <div className="flex justify-between font-bold text-sky-800"><span>تغطية التأمين ({inv.insurer})</span><span>{inv.coveragePct || covFor(inv.insurer)}%</span></div>
            <div className="flex justify-between text-sky-800"><span>حصة شركة التأمين</span><span>{money(Number(inv.insurerShare) || Math.round(Number(inv.total) * (inv.coveragePct || covFor(inv.insurer))) / 100)}</span></div>
            <div className="flex justify-between font-bold text-sky-900"><span>حصة المريض (copay)</span><span>{money(Number(inv.patientShare) || (Number(inv.total) - Math.round(Number(inv.total) * (inv.coveragePct || covFor(inv.insurer))) / 100))}</span></div>
            {inv.claimId && <div className="text-[11px] text-sky-700/80 pt-0.5 border-t border-sky-200">مطالبة التأمين: <b dir="ltr">{inv.claimId}</b> — تُتابع من شاشة التأمين والمطالبات (محاكاة نفيس)</div>}
          </div>
        )}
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
        <ZatcaBlock inv={inv} />
        {inv.status === 'مدفوعة' && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm space-y-1">
            <div className="flex justify-between font-bold text-emerald-800">
              <span>طريقة السداد</span>
              <span>{inv.payMethod === 'بنكي' ? 'بطاقة بنكية (شبكة)' : 'نقدي'}</span>
            </div>
            {inv.payMethod === 'بنكي' && (
              <>
                <div className="flex justify-between text-emerald-800">
                  <span>البطاقة</span>
                  <span dir="ltr">{inv.cardBrand || 'بطاقة'} ****{inv.cardLast4 || ''}</span>
                </div>
                <div className="text-[10px] text-amber-700 font-bold flex items-center gap-1"><ShieldCheck size={11} /> دفع تجريبي محاكى — لم يتم خصم مبلغ فعلي</div>
              </>
            )}
            {inv.paidAt && <div className="flex justify-between text-emerald-700/70 text-xs"><span>وقت التحصيل</span><span dir="ltr">{String(inv.paidAt).slice(0, 16).replace('T', ' ')}</span></div>}
          </div>
        )}
        <div className="flex items-center justify-between pt-2">
          <Badge>{inv.status}</Badge>
          {can('print','invoices') && (<Btn variant="secondary" onClick={() => printInvoiceWithQR(inv, clinic(), CLINIC.vatNo)}><Printer size={14} /> طباعة {inv.status === 'مدفوعة' ? 'الإيصال' : 'الفاتورة'}</Btn>)}
        </div>
      </div>
    </Modal>
  )
}

// فاتورة إلكترونية على غرار متطلبات هيئة الزكاة والضريبة والجمارك (ZATCA) — محاكاة للعرض
function zatcaTLV({ seller, vatNo, ts, total, vat }) {
  const enc = (tag, val) => {
    const b = new TextEncoder().encode(String(val))
    return [tag, b.length, ...b]
  }
  const bytes = new Uint8Array([...enc(1, seller), ...enc(2, vatNo), ...enc(3, ts), ...enc(4, total), ...enc(5, vat)])
  let bin = ''
  bytes.forEach((b) => { bin += String.fromCharCode(b) })
  return btoa(bin)
}

function ZatcaBlock({ inv }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    const ts = new Date(inv.paidAt || inv.date || Date.now()).toISOString()
    const payload = zatcaTLV({
      seller: clinic().name,
      vatNo: CLINIC.vatNo,
      ts,
      total: Number(inv.total || 0).toFixed(2),
      vat: Number(inv.vat || 0).toFixed(2),
    })
    QRCode.toDataURL(payload, { width: 110, margin: 1, color: { dark: '#15302b' } }).then(setSrc).catch(() => {})
  }, [inv.id])
  return (
    <div className="rounded-xl border border-primary/15 bg-primary/[0.03] p-3 flex items-center gap-3">
      {src && <img src={src} alt="QR" className="w-[84px] h-[84px] rounded-lg shrink-0" />}
      <div className="flex-1 min-w-0">
        <div className="font-bold text-[13px] text-primary">فاتورة ضريبية إلكترونية</div>
        <div className="text-[11px] text-primary/60 mt-0.5">الرقم الضريبي: <span dir="ltr">{CLINIC.vatNo}</span></div>
        <div className="text-[11px] text-primary/60">رمز QR مشفّر على نمط متطلبات هيئة الزكاة والضريبة والجمارك (المرحلة الأولى)</div>
        <div className="text-[9.5px] text-amber-600 font-bold mt-1 flex items-center gap-1"><ShieldCheck size={10} /> عرض محاكى — لا يمثل تكاملاً فعلياً مع فاتورة (Fatoora)</div>
      </div>
    </div>
  )
}

function brandOf(num) {
  const d = String(num || '').replace(/\D/g, '')
  if (d.startsWith('4')) return 'فيزا'
  if (d.startsWith('5')) return 'ماستركارد'
  if (d.startsWith('3')) return 'أمريكان إكسبريس'
  return 'بطاقة بنكية'
}

function PayModal({ inv, onClose, onPaid }) {
  const [method, setMethod] = useState('نقدي')
  const [name, setName] = useState('')
  const [num, setNum] = useState('')
  const [exp, setExp] = useState('')
  const [cvv, setCvv] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const digits = num.replace(/\D/g, '')
  const brand = brandOf(digits)
  const isIns = !!(inv.insurer && inv.insurer !== 'نقدي')
  const pct = Number(inv.coveragePct) || (isIns ? covFor(inv.insurer) : 0)
  const share = isIns ? Math.round(Number(inv.total) * pct) / 100 : 0
  const copay = isIns ? Math.round((Number(inv.total) - share) * 100) / 100 : Number(inv.total)

  async function confirm() {
    setError('')
    if (method === 'بنكي') {
      if (!name.trim()) { setError('أدخل اسم حامل البطاقة'); return }
      if (digits.length < 12 || digits.length > 19) { setError('رقم البطاقة غير صحيح'); return }
      if (!/^\d{2}\/\d{2}$/.test(exp)) { setError('تاريخ الانتهاء بصيغة MM/YY'); return }
      if (!/^\d{3,4}$/.test(cvv)) { setError('رمز CVV غير صحيح'); return }
    }
    setBusy(true)
    try {
      const payload = { id: inv.id, method }
      if (method === 'بنكي') {
        // محاكاة للعرض فقط: يُرسل آخر 4 أرقام والنوع فقط — رقم البطاقة الكامل لا يغادر المتصفح
        payload.cardBrand = brand
        payload.cardLast4 = digits.slice(-4)
      }
      const updated = await db.action('pay-invoice', payload)
      onPaid(updated)
    } catch (e) { setError(e.message); setBusy(false) }
  }

  return (
    <Modal title={`تحصيل فاتورة ${inv.id} — ${money(inv.total)}`} onClose={onClose}>
      <div className="space-y-3">
        <div className="bg-primary/4 rounded-xl p-3 text-sm">
          <b>{inv.patientName}</b> · المستحق الآن: <b className="text-primary">{money(isIns ? copay : inv.total)}</b>
        </div>
        {isIns && (
          <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm space-y-1">
            <div className="flex justify-between font-bold text-sky-800"><span>فاتورة تأمين — {inv.insurer}</span><span>{pct}% تغطية</span></div>
            <div className="flex justify-between text-sky-800"><span>يغطي التأمين (مطالبة تُنشأ تلقائياً)</span><span>{money(share)}</span></div>
            <div className="flex justify-between font-bold text-sky-900 border-t border-sky-200 pt-1"><span>يتحمل المريض الآن</span><span>{money(copay)}</span></div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          {[['نقدي', Banknote, 'تحصيل كاش في الصندوق'], ['بنكي', CreditCard, 'بطاقة بنكية (شبكة)']].map(([m, Icon, hint]) => (
            <button key={m} onClick={() => setMethod(m)}
              className={`rounded-xl border-2 p-3 text-start transition ${method === m ? 'border-primary bg-primary/5' : 'border-primary/10 hover:border-primary/30'}`}>
              <div className="flex items-center gap-2 font-bold text-sm"><Icon size={16} /> {m}</div>
              <div className="text-[11px] text-primary/50 mt-0.5">{hint}</div>
            </button>
          ))}
        </div>
        {method === 'بنكي' && (
          <div className="space-y-3 rounded-xl border border-primary/10 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-700 bg-amber-50 rounded-lg px-2.5 py-1.5">
              <ShieldCheck size={13} /> محاكاة للعرض التجريبي — لا يتم إرسال أو حفظ رقم البطاقة، تُقبل أي بطاقة تجريبية
            </div>
            <Field label="اسم حامل البطاقة" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="الاسم كما على البطاقة" />
            </Field>
            <Field label="رقم البطاقة" required>
              <div className="relative">
                <Input dir="ltr" inputMode="numeric" value={num}
                  onChange={(e) => setNum(e.target.value.replace(/[^\d]/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 '))}
                  placeholder="4242 4242 4242 4242" />
                {digits.length >= 1 && <span className="absolute top-1/2 -translate-y-1/2 end-3 text-[11px] font-bold text-primary/60">{brand}</span>}
              </div>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="تاريخ الانتهاء" required>
                <Input dir="ltr" inputMode="numeric" value={exp}
                  onChange={(e) => { let v = e.target.value.replace(/[^\d]/g, '').slice(0, 4); if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2); setExp(v) }}
                  placeholder="MM/YY" />
              </Field>
              <Field label="CVV" required>
                <Input dir="ltr" inputMode="numeric" type="password" value={cvv}
                  onChange={(e) => setCvv(e.target.value.replace(/[^\d]/g, '').slice(0, 4))} placeholder="123" />
              </Field>
            </div>
          </div>
        )}
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="flex gap-2 pt-1">
          {can('pay','invoices') && (<Btn onClick={confirm} disabled={busy} className="flex-1">{busy ? 'جارٍ التحصيل...' : method === 'بنكي' ? `ادفع ${money(isIns ? copay : inv.total)} بالبطاقة` : `تأكيد تحصيل ${money(isIns ? copay : inv.total)} نقداً`}</Btn>)}
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
        <p className="text-[10px] text-primary/40 text-center">يُقيد التحصيل محاسبياً في {method === 'بنكي' ? 'حساب البنك (1120)' : 'الصندوق (1110)'} تلقائياً</p>
      </div>
    </Modal>
  )
}

function Row({ k, v, bold }) {
  return <div className={`flex justify-between ${bold ? 'font-display font-bold text-primary text-base' : ''}`}><span>{k}</span><span>{v}</span></div>
}
