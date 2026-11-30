import { useEffect, useMemo, useState } from 'react'
import { Plus, Printer, FlaskConical, ScanLine, Trash2 } from 'lucide-react'
import { db } from '../../lib/api'
import { SPECIALTIES, LAB_TESTS, RADIOLOGY_TESTS, CLINIC, egyptian } from '../../data/clinic'
import BodyMap, { BODY_PARTS } from '../BodyMap'
import { clinic } from '../../lib/clinic'
import PatientPicker, { INSURER_OPTIONS } from '../PatientPicker'
import ListToolbar, { applyFilters } from '../ListToolbar'
import { Card, Btn, Badge, Empty, Modal, Field, Input, Select, Textarea, money } from '../ui'
import { can } from '../../lib/session'

const STAGES = ['جديد', 'جاري', 'تم']


export default function VisitsTab({ user }) {
  const [rows, setRows] = useState(null)
  const [open, setOpen] = useState(null) // visit row
  const [showNew, setShowNew] = useState(false)
  const [q, setQ] = useState('')

  const load = () => db.list('visits').then((r) => setRows(r.sort((a, b) => b.visitId.localeCompare(a.visitId)))).catch(() => setRows([]))
  useEffect(() => { load() }, [])

  if (!rows) return <div className="py-12 text-center text-primary/40 text-sm">جارٍ التحميل…</div>
  const canCreate = user.role !== 'doctor' || true // doctors can also start a visit in this demo
  const today = new Date().toISOString().slice(0, 10)
  const todays = rows.filter((v) => v.date === today)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">
          الزيارات الطبية <span className="text-sm text-primary/50">({rows.length} — اليوم {todays.length})</span>
        </h2>
        {canCreate && <Btn onClick={() => setShowNew(true)}><Plus size={15} /> زيارة جديدة</Btn>}
      </div>

      <ListToolbar
        page="visits"
        q={q} setQ={setQ} placeholder="ابحث باسم المريض أو رقم الملف أو الطبيب أو التشخيص"
        exportName={`visits-${new Date().toISOString().slice(0, 10)}`} exportTitle="الزيارات الطبية"
        exportHeaders={['الزيارة', 'التاريخ', 'المريض', 'رقم الملف', 'الطبيب', 'التخصص', 'المرحلة', 'المبلغ', 'الحالة']}
        exportRows={applyFilters(rows, q, {}, (v) => `${v.patientName || ''} ${v.mrn || ''} ${v.visitId || ''} ${v.doctor || ''} ${v.specialty || ''} ${v.diagnosis || ''}`)
          .map((v) => [v.visitId, v.date, v.patientName, v.mrn, v.doctor, v.specialty, v.stage, v.amount, v.status])}
      />

      <div className="grid md:grid-cols-3 gap-3 items-start">
        {STAGES.map((stage) => {
          const list = applyFilters(rows, q, {}, (v) => `${v.patientName || ''} ${v.mrn || ''} ${v.visitId || ''} ${v.doctor || ''} ${v.specialty || ''} ${v.diagnosis || ''}`).filter((v) => (v.stage || 'جديد') === stage)
          return (
            <div key={stage} className="bg-primary/4 rounded-2xl p-3 min-h-[200px]">
              <div className="flex items-center justify-between mb-2 px-1">
                <span className="font-display font-bold text-primary text-sm">{stage}</span>
                <span className="text-xs bg-white rounded-full px-2 py-0.5 font-bold text-primary/60">{list.length}</span>
              </div>
              <div className="space-y-2">
                {list.map((v) => (
                  <Card key={v.visitId} className="p-3 cursor-pointer hover:shadow-md transition" >
                    <div onClick={() => setOpen(v)}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm">{v.patientName}</span>
                        <span className="font-mono text-[10px] text-primary/40">{v.visitId}</span>
                      </div>
                      <div className="text-xs text-primary/60 mt-1">{v.specialty} · {v.doctor}</div>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-[11px] text-primary/50">{v.date}</span>
                        <Badge>{v.status}</Badge>
                      </div>
                      {(v.orders || []).length > 0 && (
                        <div className="flex gap-1 mt-2">
                          {v.orders.map((o) => <span key={o} className="text-[9px] font-mono bg-primary/6 text-primary/70 rounded px-1.5 py-0.5">{o}</span>)}
                        </div>
                      )}
                    </div>
                  </Card>
                ))}
                {list.length === 0 && <div className="text-center text-[11px] text-primary/35 py-6">فارغ</div>}
              </div>
            </div>
          )
        })}
      </div>

      {showNew && <NewVisit onClose={() => setShowNew(false)} onSaved={(v) => { setShowNew(false); load(); setOpen(v) }} />}
      {open && <VisitDetail visit={open} user={user} onClose={() => setOpen(null)} onChanged={() => { load() }} />}
    </div>
  )
}

function NewVisit({ onClose, onSaved }) {
  const [patients, setPatients] = useState([])
  const [picked, setPicked] = useState(null)
  const [form, setForm] = useState({ mrn: '', specialty: SPECIALTIES[0].name, date: new Date().toISOString().slice(0, 10), payment: 'نقدي', insurer: 'التعاونية' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { db.list('patients').then(setPatients).catch(() => {}) }, [])
  const spec = SPECIALTIES.find((s) => s.name === form.specialty)

  async function save() {
    setError('')
    const p = picked || patients.find((x) => x.mrn === form.mrn)
    if (!p) { setError('اختر مريضاً مسجلاً أو أضف مريضاً جديداً'); return }
    setBusy(true)
    try {
      const v = await db.insert('visits', {
        mrn: p.mrn, patientName: p.name, doctor: spec.doctor, specialty: spec.name,
        date: form.date, stage: 'جديد',
        vitals: { bp: '', pulse: '', temp: '', weight: '' },
        complaint: '', diagnosis: '', prescription: '', followUp: '',
        payment: form.payment, insurer: form.payment === 'تأمين' ? form.insurer || 'مصر للتأمين' : null,
        amount: spec.price, status: 'غير مدفوع', orders: [],
      })
      onSaved(v)
    } catch (e) { setError(e.message); setBusy(false) }
  }

  return (
    <Modal title="زيارة جديدة" onClose={onClose} wide>
      <div className="space-y-3">
        <PatientPicker value={form.mrn} onPick={(p) => { setPicked(p); setForm({ ...form, mrn: p ? p.mrn : '' }) }} />
        <Field label="العيادة">
          <Select value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })}>
            {SPECIALTIES.map((s) => <option key={s.id} value={s.name}>{s.name} — {s.doctor} ({egyptian(s.price)})</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="التاريخ"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} dir="ltr" /></Field>
          <Field label="نوع الدفع">
            <Select value={form.payment} onChange={(e) => setForm({ ...form, payment: e.target.value })}>
              <option>نقدي</option><option>تأمين</option>
            </Select>
          </Field>
        </div>
        {form.payment === 'تأمين' && (
          <Field label="شركة التأمين">
            <Select value={form.insurer} onChange={(e) => setForm({ ...form, insurer: e.target.value })}>
              {INSURER_OPTIONS.filter((i) => i !== 'نقدي').map((i) => <option key={i}>{i}</option>)}
            </Select>
          </Field>
        )}
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="flex gap-2 pt-1">
          {can('add','visits') && (<Btn onClick={save} disabled={busy} className="flex-1">إنشاء الزيارة</Btn>)}
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}

function VisitDetail({ visit, user, onClose, onChanged }) {
  const [v, setV] = useState({ vitals: {}, orders: [], ...visit })
  const [orders, setOrders] = useState([])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const isDoctor = user.role === 'doctor' || user.role === 'admin'

  useEffect(() => { db.list('orders').then((all) => setOrders(all.filter((o) => (visit.orders || []).includes(o.orderNo) || o.visitId === visit.visitId))).catch(() => {}) }, [visit.visitId])

  const set = (k) => (e) => setV({ ...v, [k]: e.target.value })
  const setVital = (k) => (e) => setV({ ...v, vitals: { ...v.vitals, [k]: e.target.value } })

  async function save(patch) {
    setBusy(true); setMsg('')
    try {
      const updated = await db.update('visits', v.visitId, patch || {
        stage: v.stage, vitals: v.vitals, complaint: v.complaint, diagnosis: v.diagnosis,
        prescription: v.prescription, followUp: v.followUp, payment: v.payment, insurer: v.insurer,
      })
      setV({ ...updated, orders: updated.orders || [] })
      setMsg('تم الحفظ')
      onChanged()
    } catch (e) { setMsg(e.message) } finally { setBusy(false) }
  }

  async function addOrder(type, test, price, bodyPart) {
    const o = await db.insert('orders', {
      type, test, bodyPart: type === 'أشعة' ? bodyPart : '', mrn: v.mrn, patientName: v.patientName,
      visitId: v.visitId, date: v.date, price, status: 'تم الطلب', result: '',
    })
    const newOrders = [...(v.orders || []), o.orderNo]
    await db.update('visits', v.visitId, { orders: newOrders })
    setV({ ...v, orders: newOrders })
    setOrders([...orders, o])
    onChanged()
  }

  async function advanceOrder(o) {
    const updated = await db.action('order-advance', { orderNo: o.orderNo })
    setOrders(orders.map((x) => (x.orderNo === o.orderNo ? updated : x)))
  }

  const stageIdx = STAGES.indexOf(v.stage || 'جديد')

  return (
    <Modal title={`زيارة ${v.visitId} — ${v.patientName}`} onClose={onClose} wide>
      <div className="space-y-4">
        {/* header info + stage */}
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="bg-primary/6 rounded-lg px-2.5 py-1 text-primary font-bold">{v.specialty}</span>
          <span className="text-primary/70">{v.doctor}</span>
          <span className="text-primary/40" dir="ltr">{v.date}</span>
          <span className="ms-auto flex items-center gap-1.5">
            {STAGES.map((s, i) => (
              <button key={s} disabled={busy || !isDoctor}
                onClick={() => { setV({ ...v, stage: s }); save({ stage: s }) }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${i === stageIdx ? 'bg-primary text-white' : i < stageIdx ? 'bg-primary/15 text-primary' : 'bg-primary/5 text-primary/40 hover:bg-primary/10'}`}>
                {s}
              </button>
            ))}
          </span>
        </div>

        {/* vitals */}
        <div>
          <h4 className="text-xs font-bold text-primary/60 mb-2">العلامات الحيوية</h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Field label="ضغط الدم"><Input value={v.vitals?.bp || ''} onChange={setVital('bp')} placeholder="120/80" dir="ltr" disabled={!isDoctor} /></Field>
            <Field label="النبض"><Input value={v.vitals?.pulse || ''} onChange={setVital('pulse')} placeholder="72" dir="ltr" disabled={!isDoctor} /></Field>
            <Field label="الحرارة"><Input value={v.vitals?.temp || ''} onChange={setVital('temp')} placeholder="37" dir="ltr" disabled={!isDoctor} /></Field>
            <Field label="الوزن"><Input value={v.vitals?.weight || ''} onChange={setVital('weight')} placeholder="70 كجم" dir="ltr" disabled={!isDoctor} /></Field>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="الشكوى الرئيسية"><Textarea rows={2} value={v.complaint || ''} onChange={set('complaint')} disabled={!isDoctor} /></Field>
          <Field label="التشخيص"><Textarea rows={2} value={v.diagnosis || ''} onChange={set('diagnosis')} disabled={!isDoctor} /></Field>
        </div>
        <Field label="الروشتة / العلاج"><Textarea rows={3} value={v.prescription || ''} onChange={set('prescription')} disabled={!isDoctor} placeholder="اسم الدواء — الجرعة — المدة" /></Field>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
          <Field label="ميعاد المتابعة"><Input type="date" value={v.followUp || ''} onChange={set('followUp')} dir="ltr" disabled={!isDoctor} /></Field>
          <Field label="نوع الدفع">
            <Select value={v.payment || 'نقدي'} onChange={set('payment')} disabled={!isDoctor}>
              <option>نقدي</option><option>تأمين</option>
            </Select>
          </Field>
          {(v.payment === 'تأمين') && (
            <Field label="شركة التأمين">
              <Select value={v.insurer || 'مصر للتأمين'} onChange={set('insurer')} disabled={!isDoctor}>
                <option>مصر للتأمين</option><option>أليانز</option><option>ميت لايف</option><option>أكسا</option><option>بوبا</option><option>أخرى</option>
              </Select>
            </Field>
          )}
          <div className="text-sm"><span className="text-primary/50 text-xs block mb-1">قيمة الكشف</span><b className="text-primary">{money(v.amount)}</b></div>
        </div>

        {/* orders */}
        <div className="border-t border-primary/10 pt-3">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-bold text-primary/60">طلبات التحاليل والأشعة</h4>
            {isDoctor && <NewOrder onAdd={addOrder} />}
          </div>
          {orders.length === 0 ? <p className="text-[11px] text-primary/40">لا توجد طلبات بعد</p> : (
            <div className="space-y-1.5">
              {orders.map((o) => (
                <div key={o.orderNo} className="flex items-center gap-2 rounded-xl bg-primary/3 px-3 py-2 text-sm flex-wrap">
                  {o.type === 'معمل' ? <FlaskConical size={14} className="text-sky-600" /> : <ScanLine size={14} className="text-violet-600" />}
                  <span className="font-mono text-[10px] text-primary/40">{o.orderNo}</span>
                  <span className="font-bold">{o.test}</span>
                  {o.bodyPart && <span className="text-xs text-primary/50">({o.bodyPart})</span>}
                  <span className="text-xs text-primary/50">{money(o.price)}</span>
                  <span className="ms-auto flex items-center gap-2">
                    <Badge>{o.status}</Badge>
                    {isDoctor && o.status !== 'تم التسليم للمريض' && (
                      <Btn size="sm" variant="ghost" onClick={() => advanceOrder(o)}>التالي ←</Btn>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* footer actions */}
        <div className="flex items-center gap-2 border-t border-primary/10 pt-3 flex-wrap">
          {isDoctor && can('edit','visits') && <Btn onClick={() => save()} disabled={busy}>حفظ الزيارة</Btn>}
          {can('print','visits') && (<Btn variant="secondary" onClick={() => printPrescription(v)}><Printer size={14} /> طباعة الروشتة</Btn>)}
          {msg && <span className="text-xs font-bold text-emerald-600">{msg}</span>}
          <span className="ms-auto"><Badge>{v.status}</Badge></span>
        </div>
      </div>
    </Modal>
  )
}

function NewOrder({ onAdd }) {
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState('معمل')
  const [testIdx, setTestIdx] = useState(0)
  const [bodyPart, setBodyPart] = useState('الصدر')
  const [mapOpen, setMapOpen] = useState(false)
  const tests = kind === 'معمل' ? LAB_TESTS : RADIOLOGY_TESTS

  return (
    <>
    <span className="inline-flex items-center gap-1.5">
      {!open ? (
        <Btn size="sm" variant="ghost" onClick={() => setOpen(true)}><Plus size={13} /> طلب تحليل / أشعة</Btn>
      ) : (
        <span className="inline-flex items-center gap-1.5 flex-wrap">
          <Select value={kind} onChange={(e) => { setKind(e.target.value); setTestIdx(0) }} className="!w-24 !py-1 !text-xs">
            <option>معمل</option><option>أشعة</option>
          </Select>
          <Select value={testIdx} onChange={(e) => setTestIdx(Number(e.target.value))} className="!w-44 !py-1 !text-xs">
            {tests.map((t, i) => <option key={t.name} value={i}>{t.name} ({egyptian(t.price)})</option>)}
          </Select>
          {kind === 'أشعة' && (
            <button onClick={() => setMapOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-50 border border-violet-200 text-violet-700 px-2.5 py-1 text-xs font-bold hover:bg-violet-100 transition">
              {bodyPart} — اختر من الجسم
            </button>
          )}
          <Btn size="sm" onClick={() => { onAdd(kind, tests[testIdx].name, tests[testIdx].price, bodyPart); setOpen(false) }}>إضافة</Btn>
          {can('del','visits') && (<Btn size="sm" variant="ghost" onClick={() => setOpen(false)}><Trash2 size={12} /></Btn>)}
        </span>
      )}
    </span>
    {mapOpen && (
      <div className="fixed inset-0 z-50 grid place-items-center bg-primary/30 backdrop-blur-sm p-4" onClick={() => setMapOpen(false)}>
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-4" onClick={(e) => e.stopPropagation()} dir="rtl">
          <h3 className="font-display font-bold text-primary text-sm mb-1">حدد منطقة الأشعة على الجسم</h3>
          <p className="text-[11px] text-primary/50 mb-2">المحدد الآن: <b className="text-violet-700">{bodyPart}</b></p>
          <BodyMap value={bodyPart} onChange={(p) => { setBodyPart(p); setMapOpen(false) }} height={330} />
          <div className="flex flex-wrap gap-1 mt-2 justify-center">
            {BODY_PARTS.map((b) => (
              <button key={b} onClick={() => { setBodyPart(b); setMapOpen(false) }}
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition ${b === bodyPart ? 'bg-violet-600 text-white' : 'bg-primary/6 text-primary/60 hover:bg-primary/12'}`}>{b}</button>
            ))}
          </div>
        </div>
      </div>
    )}
    </>
  )
}

function printPrescription(v) {
  const w = window.open('', '_blank', 'width=700,height=900')
  if (!w) return
  const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  w.document.write(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>روشتة ${esc(v.visitId)}</title>
  <style>
    body{font-family:'Segoe UI',Tahoma,sans-serif;padding:40px;color:#15302b;line-height:1.8}
    .head{border-bottom:3px double #0e5c4f;padding-bottom:12px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:end}
    h1{color:#0e5c4f;font-size:22px;margin:0}
    .muted{color:#777;font-size:13px}
    .rx{font-size:34px;color:#0e5c4f;font-weight:bold}
    table{width:100%;border-collapse:collapse;margin-top:8px;font-size:14px}
    td{padding:6px 4px;border-bottom:1px solid #eee;vertical-align:top}
    .lbl{color:#0e5c4f;font-weight:bold;width:120px}
    .foot{margin-top:40px;display:flex;justify-content:space-between;font-size:13px}
    .sig{border-top:1px solid #999;padding-top:6px;width:200px;text-align:center}
  </style></head><body>
  <div class="head">
    <div><h1>${esc(clinic().name)}</h1><div class="muted">${esc(clinic().tagline)} — ${esc(clinic().phone)}</div></div>
    <div class="rx">℞</div>
  </div>
  <table>
    <tr><td class="lbl">المريض</td><td>${esc(v.patientName)} (${esc(v.mrn)})</td><td class="lbl">التاريخ</td><td dir="ltr">${esc(v.date)}</td></tr>
    <tr><td class="lbl">الطبيب</td><td>${esc(v.doctor)}</td><td class="lbl">التخصص</td><td>${esc(v.specialty)}</td></tr>
    <tr><td class="lbl">التشخيص</td><td colspan="3">${esc(v.diagnosis) || '—'}</td></tr>
  </table>
  <h3 style="color:#0e5c4f;margin-bottom:4px">العلاج</h3>
  <div style="white-space:pre-wrap;border:1px solid #ddd;border-radius:8px;padding:14px;min-height:120px">${esc(v.prescription) || '—'}</div>
  <table><tr><td class="lbl">ميعاد المتابعة</td><td dir="ltr">${esc(v.followUp) || '—'}</td></tr></table>
  <div class="foot"><span class="muted">${esc(CLINIC.address)}</span><span class="sig">توقيع الطبيب</span></div>
  <script>window.onload=()=>window.print()<\/script>
  </body></html>`)
  w.document.close()
}
