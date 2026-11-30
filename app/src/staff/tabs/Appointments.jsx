import { useEffect, useMemo, useState } from 'react'
import { ChevronRight, ChevronLeft, Plus, Phone } from 'lucide-react'
import { db } from '../../lib/api'
import PatientCard from '../PatientCard'
import ListToolbar from '../ListToolbar'
import { SPECIALTIES, AR_DAYS, AR_MONTHS, egyptian } from '../../data/clinic'
import { Card, Btn, Badge, Empty, Spinner, Modal, Field, Input, Select, Textarea } from '../ui'
import { can } from '../../lib/session'

const KIND_LABEL = { clinic: 'كشف', lab: 'تحاليل', radiology: 'أشعة', كشف: 'كشف', تحاليل: 'تحاليل', أشعة: 'أشعة' }

export default function AppointmentsTab({ user }) {
  const [rows, setRows] = useState(null)
  const [cursor, setCursor] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() } })
  const [selected, setSelected] = useState(() => new Date().toISOString().slice(0, 10))
  const [showNew, setShowNew] = useState(false)
  const [cardPatient, setCardPatient] = useState(null)
  const [q, setQ] = useState('')
  const patientsRef = { current: null }

  async function openPatient(b) {
    try {
      if (!patientsRef.current) patientsRef.current = await db.list('patients')
      const p = (patientsRef.current || []).find((x) => (b.mrn && x.mrn === b.mrn) || (b.phone && x.phone === b.phone))
      setCardPatient(p || { mrn: b.mrn || '—', name: b.name, phone: b.phone })
    } catch { setCardPatient({ mrn: '—', name: b.name, phone: b.phone }) }
  }

  const load = () => db.list('bookings').then(setRows).catch(() => setRows([]))
  useEffect(() => { load() }, [])

  const byDate = useMemo(() => {
    const m = {}
    for (const r of rows || []) (m[r.date] = m[r.date] || []).push(r)
    for (const k of Object.keys(m)) m[k].sort((a, b) => String(a.time).localeCompare(String(b.time)))
    return m
  }, [rows])

  if (!rows) return <Spinner />
  const dayRows = byDate[selected] || []

  async function setStatus(ref, status) {
    await db.update('bookings', ref, { status })
    load()
  }
  async function arrive(ref) {
    try {
      await db.action('booking-arrive', { ref })
    } catch (e) { alert(e.message || 'تعذر تسجيل الوصول') }
    load()
  }
  async function markReminder(ref) {
    await db.update('bookings', ref, { reminder: 'تم الإرسال' })
    load()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">المواعيد والحجوزات</h2>
        {user.role !== 'doctor' && can('add','bookings') && <Btn onClick={() => setShowNew(true)}><Plus size={15} /> حجز جديد</Btn>}
      </div>

      <div className="grid lg:grid-cols-[340px_1fr] gap-4 items-start">
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <button className="p-1.5 rounded-lg hover:bg-primary/8 text-primary" onClick={() => setCursor((c) => shift(c, 1))}><ChevronRight size={18} /></button>
            <div className="font-display font-bold text-primary">{AR_MONTHS[cursor.m]} {cursor.y}</div>
            <button className="p-1.5 rounded-lg hover:bg-primary/8 text-primary" onClick={() => setCursor((c) => shift(c, -1))}><ChevronLeft size={18} /></button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-primary/50 mb-1">
            {AR_DAYS.map((d) => <div key={d}>{d.slice(0, 3)}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {calendarCells(cursor).map((cell, i) => {
              if (!cell) return <div key={i} />
              const count = (byDate[cell.iso] || []).length
              const isSel = cell.iso === selected
              const isToday = cell.iso === new Date().toISOString().slice(0, 10)
              return (
                <button key={i} onClick={() => setSelected(cell.iso)}
                  className={`relative aspect-square rounded-xl text-xs font-bold transition ${isSel ? 'bg-primary text-white' : isToday ? 'bg-secondary/20 text-primary' : 'hover:bg-primary/8 text-primary/80'}`}>
                  {cell.day}
                  {count > 0 && <span className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 w-4 h-3.5 rounded-full text-[9px] grid place-items-center ${isSel ? 'bg-white/25 text-white' : 'bg-primary text-white'}`}>{count}</span>}
                </button>
              )
            })}
          </div>
        </Card>

        <Card className="p-4">
          <h3 className="font-display font-bold text-primary mb-3">حجوزات يوم {selected}</h3>
          <div className="mb-3">
            <ListToolbar
        page="bookings"
              q={q} setQ={setQ} placeholder="ابحث باسم المريض أو الجوال أو رقم الحجز"
              exportName={`bookings-${selected}`} exportTitle={`حجوزات ${selected}`}
              exportHeaders={['الحجز', 'المريض', 'الجوال', 'التاريخ', 'الوقت', 'العيادة', 'الطبيب', 'الحالة']}
              exportRows={dayRows.filter((b) => !q || `${b.name} ${b.phone} ${b.ref} ${b.doctor || ''}`.includes(q))
                .map((b) => [b.ref, b.name, b.phone, b.date, b.time, b.clinic || b.specialty || '', b.doctor || '', b.status])}
            />
          </div>
          {dayRows.length === 0 ? <Empty text="لا توجد حجوزات في هذا اليوم" /> : (
            <div className="space-y-2">
              {dayRows.filter((b) => !q || `${b.name} ${b.phone} ${b.ref} ${b.doctor || ''}`.includes(q)).map((b) => (
                <div key={b.ref} onClick={() => openPatient(b)} title="اضغط لفتح ملف المريض" className="flex items-center gap-3 rounded-xl border border-primary/10 px-3 py-2.5 flex-wrap cursor-pointer hover:border-primary/30 hover:bg-primary/[0.02] transition">
                  <div className="w-14 text-center">
                    <div className="font-bold text-primary text-sm" dir="ltr">{b.time}</div>
                    <div className="text-[10px] text-primary/50">{KIND_LABEL[b.kind] || b.kind}</div>
                  </div>
                  <div className="flex-1 min-w-[140px]">
                    <div className="font-bold text-sm">{b.name}</div>
                    <div className="text-xs text-primary/60">{b.service}{b.doctor && b.doctor !== '—' ? ` · ${b.doctor}` : ''}{b.price ? ` · ${egyptian(b.price)}` : ''}</div>
                    {b.notes && <div className="text-[11px] text-primary/45 mt-0.5">{b.notes}</div>}
                  </div>
                  <a href={`tel:${b.phone}`} onClick={(e) => e.stopPropagation()} className="p-2 rounded-lg bg-primary/6 text-primary hover:bg-primary/12" title={b.phone}><Phone size={14} /></a>
                  <Badge>{b.status}</Badge>
                  {b.reminder && <span title="حالة تذكير الموعد (واتساب/SMS — حالة فقط)" className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${b.reminder === 'تم الإرسال' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>تذكير: {b.reminder}</span>}
                  {user.role !== 'doctor' && (
                    <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                      {b.status === 'مؤكد' && <Btn size="sm" variant="success" title="تسجيل وصول المريض — يدخل دور الانتظار تلقائياً" onClick={() => arrive(b.ref)}>وصل</Btn>}
                      {b.status !== 'ملغي' && b.status !== 'وصل' && <Btn size="sm" variant="danger" onClick={() => setStatus(b.ref, 'ملغي')}>إلغاء</Btn>}
                      {b.reminder === 'مجدول' && <Btn size="sm" variant="ghost" onClick={() => markReminder(b.ref)}>سُجل الإرسال</Btn>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {showNew && <NewBooking onClose={() => setShowNew(false)} onSaved={() => { setShowNew(false); load() }} />}
      {cardPatient && <PatientCard patient={cardPatient} onClose={() => setCardPatient(null)} />}
    </div>
  )
}

function shift(c, delta) {
  const m = c.m + delta
  return { y: c.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 }
}

function calendarCells({ y, m }) {
  const first = new Date(y, m, 1)
  const days = new Date(y, m + 1, 0).getDate()
  const cells = []
  for (let i = 0; i < first.getDay(); i++) cells.push(null)
  for (let d = 1; d <= days; d++) cells.push({ day: d, iso: `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}` })
  return cells
}

const SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30']

function NewBooking({ onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', phone: '', nationalId: '', gender: 'ذكر', age: '', insurer: 'نقدي', specialtyId: SPECIALTIES[0].id, date: new Date().toISOString().slice(0, 10), time: SLOTS[0], notes: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [mode, setMode] = useState('existing') // existing | new
  const [patients, setPatients] = useState(null)
  const [pq, setPq] = useState('')
  const [picked, setPicked] = useState(null)
  const spec = SPECIALTIES.find((s) => s.id === form.specialtyId)

  useEffect(() => { db.list('patients').then(setPatients).catch(() => setPatients([])) }, [])

  const matches = (patients || []).filter((pt) => {
    if (!pq.trim()) return true
    const q = pq.trim()
    return pt.name.includes(q) || (pt.phone || '').includes(q) || (pt.nationalId || '').includes(q) || pt.mrn.includes(q)
  }).slice(0, 6)

  async function save() {
    setError('')
    const name = mode === 'existing' ? (picked || {}).name || '' : form.name.trim()
    const phone = mode === 'existing' ? (picked || {}).phone || '' : form.phone.trim()
    if (mode === 'existing' && !picked) { setError('اختر المريض من القائمة'); return }
    if (!name || !phone) { setError('الاسم ورقم الهاتف مطلوبان'); return }
    setBusy(true)
    try {
      await db.insert('bookings', {
        kind: 'clinic', service: `عيادة ${spec.name}`, doctor: spec.doctor, price: spec.price,
        date: form.date, time: form.time, name, phone,
        ...(picked ? { mrn: picked.mrn } : {
          nationalId: form.nationalId.trim(), gender: form.gender,
          age: form.age === '' ? null : Number(form.age), insurer: form.insurer,
        }),
        notes: form.notes.trim(),
      })
      onSaved()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <Modal title="حجز موعد جديد" onClose={onClose}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-1 bg-primary/6 rounded-xl p-1 text-sm font-bold">
          <button type="button" onClick={() => setMode('existing')} className={`rounded-lg py-2 transition ${mode === 'existing' ? 'bg-white text-primary shadow' : 'text-primary/50'}`}>مريض مسجل — بحث بالاسم أو الهاتف</button>
          <button type="button" onClick={() => setMode('new')} className={`rounded-lg py-2 transition ${mode === 'new' ? 'bg-white text-primary shadow' : 'text-primary/50'}`}>+ مريض جديد — ملف كامل</button>
        </div>
        {mode === 'existing' ? (
          picked ? (
            <div className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5">
              <div>
                <div className="font-bold text-sm text-emerald-900">{picked.name}</div>
                <div className="text-[11px] text-emerald-700/70"><span className="font-mono">{picked.mrn}</span> · <span dir="ltr">{picked.phone}</span>{picked.nationalId ? <> · هوية <span dir="ltr">{picked.nationalId}</span></> : null}</div>
              </div>
              <Btn size="sm" variant="ghost" onClick={() => setPicked(null)}>تغيير</Btn>
            </div>
          ) : (
            <Field label="ابحث بالاسم أو الهاتف أو رقم الهوية" required>
              <Input value={pq} onChange={(e) => setPq(e.target.value)} placeholder="مثال: سلطان أو 0555001003" autoFocus />
              <div className="mt-1.5 rounded-xl border border-primary/10 divide-y divide-primary/6 max-h-44 overflow-y-auto">
                {!patients ? <div className="p-3 text-center"><Spinner /></div> : matches.length === 0 ? (
                  <div className="p-3 text-center text-xs text-primary/40">لا يوجد مريض مطابق — بدّل إلى "مريض جديد"</div>
                ) : matches.map((pt) => (
                  <button key={pt.mrn} type="button" onClick={() => setPicked(pt)} className="w-full text-start px-3 py-2 hover:bg-primary/4 transition">
                    <div className="font-bold text-sm">{pt.name}</div>
                    <div className="text-[11px] text-primary/50"><span className="font-mono">{pt.mrn}</span> · <span dir="ltr">{pt.phone}</span>{pt.nationalId ? <> · هوية <span dir="ltr">{pt.nationalId}</span></> : null}</div>
                  </button>
                ))}
              </div>
            </Field>
          )
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="اسم المريض" required><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="رقم الهاتف" required><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} dir="ltr" /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="رقم الهوية / الإقامة"><Input value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} dir="ltr" /></Field>
              <Field label="النوع">
                <Select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}><option>ذكر</option><option>أنثى</option></Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="السن"><Input type="number" min="0" max="120" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} dir="ltr" /></Field>
              <Field label="التأمين">
                <Select value={form.insurer} onChange={(e) => setForm({ ...form, insurer: e.target.value })}>
                  <option>نقدي</option><option>التعاونية</option><option>بوبا العربية</option><option>ميدغلف</option><option>الراجحي تكافل</option><option>ملاذ</option>
                </Select>
              </Field>
            </div>
            <p className="text-[11px] text-primary/45 leading-relaxed">يُنشأ ملف المريض تلقائياً عند حفظ الحجز بنفس هذه البيانات، ويظهر فوراً في قائمة المرضى.</p>
          </>
        )}
        <Field label="العيادة">
          <Select value={form.specialtyId} onChange={(e) => setForm({ ...form, specialtyId: e.target.value })}>
            {SPECIALTIES.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.doctor} ({egyptian(s.price)})</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="التاريخ"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} dir="ltr" /></Field>
          <Field label="الوقت">
            <Select value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} dir="ltr">
              {SLOTS.map((t) => <option key={t}>{t}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="ملاحظات"><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="flex gap-2 pt-1">
          {can('edit','bookings') && (<Btn onClick={save} disabled={busy} className="flex-1">حفظ الحجز</Btn>)}
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}
