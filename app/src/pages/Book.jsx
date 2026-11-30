import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Stethoscope, FlaskConical, ScanLine, Check, ChevronLeft, CalendarDays, Clock,
  Loader2, CheckCircle2, ArrowLeft, User, Phone, Home as HomeIcon,
} from 'lucide-react'
import {
  SPECIALTIES, LAB_TESTS, RADIOLOGY_TESTS, CLINIC_SLOTS, SERVICE_SLOTS,
  AR_DAYS, AR_MONTHS, egyptian, formatDateAr,
} from '../data/clinic'
import { db } from '../lib/api'


const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const CATS = [
  { id: 'clinic', label: 'عيادة', icon: Stethoscope },
  { id: 'lab', label: 'معمل', icon: FlaskConical },
  { id: 'radiology', label: 'أشعة', icon: ScanLine },
]

function nextDays(count = 14) {
  const out = []
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() + 1)
  while (out.length < count) {
    if (d.getDay() !== 5) out.push(new Date(d))
    d.setDate(d.getDate() + 1)
  }
  return out
}

export default function Book() {
  const [params] = useSearchParams()
  const initialCat = CATS.some((c) => c.id === params.get('cat')) ? params.get('cat') : 'clinic'

  const [cat, setCat] = useState(initialCat)
  const [service, setService] = useState(null)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [form, setForm] = useState({ name: '', phone: '', nationalId: '', notes: '' })
  const [step, setStep] = useState(1)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')
  const [booking, setBooking] = useState(null)

  const days = useMemo(() => nextDays(14), [])
  const slots = cat === 'clinic' ? CLINIC_SLOTS : SERVICE_SLOTS

  // preselect a specialty coming from a card link
  useEffect(() => {
    const id = params.get('id')
    if (id && cat === 'clinic') {
      const sp = SPECIALTIES.find((s) => s.id === id)
      if (sp) {
        setService({ kind: 'clinic', name: sp.name, doctor: sp.doctor, price: sp.price })
        setStep(2)
      }
    }
  }, [params, cat])

  function pickClinic(sp) {
    setService({ kind: 'clinic', name: sp.name, doctor: sp.doctor, price: sp.price })
    setTime(''); setStep(2)
  }
  function pickTest(t, kind) {
    setService({ kind, name: t.name, doctor: '', price: t.price })
    setTime(''); setStep(2)
  }

  function reset() {
    setService(null); setDate(''); setTime('')
    setForm({ name: '', phone: '', notes: '' })
    setStep(1); setStatus('idle'); setError(''); setBooking(null)
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    const name = form.name.trim()
    const phone = form.phone.trim()
    if (name.length < 3) { setError('يرجى كتابة الاسم بالكامل.'); return }
    if (phone.replace(/\D/g, '').length < 8) { setError('يرجى كتابة رقم هاتف صحيح.'); return }

    setStatus('saving')
    const ref = 'BK-' + String(Date.now()).slice(-6)
    const row = {
      ref,
      kind: service.kind,
      service: service.name,
      doctor: service.doctor || '—',
      price: service.price,
      date, time,
      name, phone, nationalId: form.nationalId.trim(),
      notes: form.notes.trim(),
      status: 'مؤكد',
      createdAtLocal: new Date().toISOString(),
    }
    try {
      await db.insert('bookings', row)
      setBooking(row)
      setStatus('done')
      setStep(4)
    } catch (err) {
      setStatus('idle')
      setError('تعذّر تسجيل الحجز الآن. يرجى المحاولة مرة أخرى أو الاتصال بالاستقبال.')
    }
  }

  if (step === 4 && booking) return <Confirmation booking={booking} onNew={reset} />

  return (
    <div className="max-w-6xl mx-auto px-5 md:px-8 py-8 md:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-secondary font-display font-bold text-sm">حجز موعد</p>
          <h1 className="font-display font-bold text-2xl md:text-4xl text-primary mt-1">احجز في خطوات قليلة</h1>
        </div>
        <Steps step={step} />
      </div>

      <div className="mt-8 grid lg:grid-cols-[1.5fr_1fr] gap-5 items-start">
        <div className="rounded-3xl bg-white border border-primary/10 p-5 md:p-7">
          {step === 1 && (
            <>
              <div className="flex gap-2 p-1 rounded-2xl bg-primary/[0.05] w-fit">
                {CATS.map((c) => {
                  const Icon = c.icon
                  const active = cat === c.id
                  return (
                    <button key={c.id} onClick={() => { setCat(c.id); setService(null) }}
                      className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-display font-semibold transition-colors ${active ? 'bg-primary text-[rgb(var(--color-bg))]' : 'text-[#15302b]/65 hover:text-primary'}`}>
                      <Icon size={16} /> {c.label}
                    </button>
                  )
                })}
              </div>

              <div className="mt-6 space-y-2.5">
                {cat === 'clinic' && SPECIALTIES.map((sp) => {
                  const Icon = sp.icon
                  return (
                    <button key={sp.id} onClick={() => pickClinic(sp)}
                      className="w-full text-right flex items-center gap-3 p-3.5 rounded-2xl border border-primary/10 hover:border-primary/35 hover:bg-primary/[0.03] transition-colors">
                      <span className="grid place-items-center w-11 h-11 rounded-xl bg-primary/8 text-primary shrink-0"><Icon size={19} /></span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-display font-semibold text-[14.5px] text-[#15302b]">{sp.name}</span>
                        <span className="block text-[12px] text-[#15302b]/55 truncate">{sp.doctor} · {sp.days}</span>
                      </span>
                      <span className="font-display font-bold text-primary text-[13px] shrink-0">{egyptian(sp.price)}</span>
                    </button>
                  )
                })}
                {(cat === 'lab' ? LAB_TESTS : cat === 'radiology' ? RADIOLOGY_TESTS : []).map((t) => (
                  <button key={t.name} onClick={() => pickTest(t, cat)}
                    className="w-full text-right flex items-center gap-3 p-3.5 rounded-2xl border border-primary/10 hover:border-primary/35 hover:bg-primary/[0.03] transition-colors">
                    <span className="grid place-items-center w-11 h-11 rounded-xl bg-primary/8 text-primary shrink-0">
                      {cat === 'lab' ? <FlaskConical size={19} /> : <ScanLine size={19} />}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-display font-semibold text-[14.5px] text-[#15302b]">{t.name}</span>
                      <span className="block text-[12px] text-[#15302b]/55 truncate">{t.note}</span>
                    </span>
                    <span className="font-display font-bold text-primary text-[13px] shrink-0">{egyptian(t.price)}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 2 && service && (
            <>
              <StepHead title="اختر الموعد" onBack={() => setStep(1)} />
              <p className="mt-1 text-[12.5px] text-[#15302b]/55 flex items-center gap-1.5">
                <Clock size={13} /> الجمعة إجازة — {service.kind === 'clinic' ? 'العيادات من 9 ص إلى 6 م' : 'المعمل والأشعة من 8 ص إلى 8 م'}
              </p>

              <div className="mt-5 flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
                {days.map((d) => {
                  const key = iso(d)
                  const active = key === date
                  return (
                    <button key={key} onClick={() => { setDate(key); setTime('') }}
                      className={`shrink-0 w-[70px] py-3 rounded-2xl border text-center transition-colors ${active ? 'bg-primary text-[rgb(var(--color-bg))] border-primary' : 'bg-white border-primary/12 text-[#15302b]/70 hover:border-primary/35'}`}>
                      <span className="block text-[11px] opacity-70">{AR_DAYS[d.getDay()]}</span>
                      <span className="block font-display font-bold text-lg leading-tight">{d.getDate()}</span>
                      <span className="block text-[10.5px] opacity-70">{AR_MONTHS[d.getMonth()]}</span>
                    </button>
                  )
                })}
              </div>

              {date ? (
                <>
                  <p className="mt-5 text-[12.5px] text-[#15302b]/55">المواعيد المتاحة يوم {formatDateAr(date)}</p>
                  <div className="mt-3 grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {slots.map((s) => (
                      <button key={s} onClick={() => setTime(s)} dir="ltr"
                        className={`py-2.5 rounded-xl border text-[13px] font-medium transition-colors ${time === s ? 'bg-secondary text-[#2a2107] border-secondary' : 'bg-white border-primary/12 text-[#15302b]/75 hover:border-primary/35'}`}>
                        {s}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p className="mt-5 text-[13px] text-[#15302b]/50">اختر يومًا لعرض المواعيد المتاحة.</p>
              )}

              <button onClick={() => setStep(3)} disabled={!date || !time}
                className="mt-6 flex items-center justify-center gap-2 w-full py-3.5 rounded-2xl bg-primary text-[rgb(var(--color-bg))] text-sm font-display font-semibold disabled:opacity-40">
                متابعة إلى بياناتك <ChevronLeft size={17} />
              </button>
            </>
          )}

          {step === 3 && service && (
            <>
              <StepHead title="بيانات الحجز" onBack={() => setStep(2)} />
              <form onSubmit={submit} className="mt-4 space-y-4">
                <label className="block">
                  <span className="block text-[12.5px] text-[#15302b]/60 mb-1.5">الاسم بالكامل</span>
                  <div className="flex items-center gap-2 px-4 rounded-xl bg-primary/[0.04] border border-primary/12 focus-within:border-primary/40 focus-within:bg-white transition-colors">
                    <User size={16} className="text-primary/60" />
                    <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="مثال: مريم عبد الحميد"
                      className="flex-1 bg-transparent py-3 text-sm outline-none" />
                  </div>
                </label>
                <label className="block">
                  <span className="block text-[12.5px] text-[#15302b]/60 mb-1.5">رقم الهاتف</span>
                  <div className="flex items-center gap-2 px-4 rounded-xl bg-primary/[0.04] border border-primary/12 focus-within:border-primary/40 focus-within:bg-white transition-colors" dir="ltr">
                    <Phone size={16} className="text-primary/60" />
                    <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      inputMode="tel" placeholder="01xxxxxxxxx"
                      className="flex-1 bg-transparent py-3 text-sm outline-none" />
                  </div>
                </label>
                <label className="block">
                  <span className="block text-[12.5px] text-[#15302b]/60 mb-1.5">رقم الهوية/الإقامة (اختياري)</span>
                  <div className="flex items-center gap-2 px-4 rounded-xl bg-primary/[0.04] border border-primary/12 focus-within:border-primary/40 focus-within:bg-white transition-colors" dir="ltr">
                    <input value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                      inputMode="numeric" placeholder="10 أرقام — تبدأ بـ1 سعودي أو 2 إقامة"
                      className="flex-1 bg-transparent py-3 text-sm outline-none" />
                  </div>
                </label>
                <label className="block">
                  <span className="block text-[12.5px] text-[#15302b]/60 mb-1.5">ملاحظات (اختياري)</span>
                  <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3}
                    placeholder="أي تفاصيل تود إخبار الفريق بها"
                    className="w-full px-4 py-3 rounded-xl bg-primary/[0.04] border border-primary/12 text-sm outline-none focus:border-primary/40 focus:bg-white transition-colors resize-none" />
                </label>

                {error && <p className="text-[13px] text-[#b3261e] bg-[#b3261e]/8 rounded-xl px-3 py-2">{error}</p>}

                <button type="submit" disabled={status === 'saving'}
                  className="flex items-center justify-center gap-2 w-full py-3.5 rounded-2xl bg-primary text-[rgb(var(--color-bg))] text-sm font-display font-semibold disabled:opacity-60">
                  {status === 'saving' ? <Loader2 size={17} className="animate-spin" /> : <Check size={17} />}
                  {status === 'saving' ? 'جارٍ تأكيد الحجز…' : 'تأكيد الحجز'}
                </button>
              </form>
            </>
          )}
        </div>

        <aside className="rounded-3xl bg-[#0B2E28] text-[rgb(var(--color-bg))] p-5 md:p-6">
          <h2 className="font-display font-bold text-[15px] flex items-center gap-2"><CalendarDays size={17} /> ملخص الحجز</h2>
          <dl className="mt-4 space-y-3 text-[13px]">
            <Row label="الخدمة" value={service ? service.name : 'لم يتم الاختيار'} />
            {service?.doctor && <Row label="الطبيب" value={service.doctor} />}
            <Row label="السعر" value={service ? egyptian(service.price) : '—'} accent />
            <Row label="التاريخ" value={date ? formatDateAr(date) : '—'} />
            <Row label="الموعد" value={time || '—'} />
          </dl>
          <div className="mt-5 pt-4 border-t border-[rgb(var(--color-bg))]/15 text-[12px] text-[rgb(var(--color-bg))]/55 leading-relaxed">
            الحجز مؤكد مباشرة ويظهر في تقويم الاستقبال. يُرجى الحضور قبل الموعد ١٠ دقائق.
          </div>
          {step > 1 && (
            <button onClick={reset} className="mt-4 text-[12px] text-secondary hover:underline">إعادة البدء</button>
          )}
        </aside>
      </div>
    </div>
  )
}

function Row({ label, value, accent }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-dashed border-[rgb(var(--color-bg))]/12 pb-2.5 last:border-0">
      <dt className="text-[rgb(var(--color-bg))]/50">{label}</dt>
      <dd className={`text-left font-medium ${accent ? 'text-secondary font-display font-bold' : ''}`}>{value}</dd>
    </div>
  )
}

function Steps({ step }) {
  const labels = ['الخدمة', 'الموعد', 'بياناتك']
  return (
    <ol className="flex items-center gap-2">
      {labels.map((l, i) => {
        const n = i + 1
        const active = step === n
        const done = step > n
        return (
          <li key={l} className="flex items-center gap-2">
            <span className={`grid place-items-center w-7 h-7 rounded-full text-[12px] font-bold ${done ? 'bg-primary text-[rgb(var(--color-bg))]' : active ? 'bg-secondary text-[#2a2107]' : 'bg-primary/8 text-primary/50'}`}>
              {done ? <Check size={13} /> : n}
            </span>
            <span className={`text-[12px] ${active ? 'text-primary font-semibold' : 'text-[#15302b]/45'}`}>{l}</span>
            {i < 2 && <span className="w-5 h-px bg-primary/15 mx-1" />}
          </li>
        )
      })}
    </ol>
  )
}

function StepHead({ title, onBack }) {
  return (
    <div className="flex items-center gap-3">
      <button onClick={onBack} className="grid place-items-center w-9 h-9 rounded-full bg-primary/6 text-primary hover:bg-primary/12 transition-colors">
        <ArrowLeft size={17} />
      </button>
      <h2 className="font-display font-bold text-lg text-primary">{title}</h2>
    </div>
  )
}

function Confirmation({ booking, onNew }) {
  return (
    <div className="max-w-2xl mx-auto px-5 md:px-8 py-12 md:py-20">
      <div className="rounded-[32px] bg-white border border-primary/10 p-7 md:p-10 text-center rise">
        <span className="grid place-items-center w-20 h-20 rounded-full bg-primary/8 text-primary mx-auto">
          <CheckCircle2 size={40} strokeWidth={1.6} />
        </span>
        <h1 className="mt-6 font-display font-bold text-2xl md:text-3xl text-primary">تم تأكيد حجزك</h1>
        <p className="mt-2 text-[14px] text-[#15302b]/60">
          شكرًا {booking.name}، سنتواصل معك على {booking.phone} لتأكيد التفاصيل.
        </p>

        <div className="mt-6 rounded-2xl bg-primary/[0.04] p-5 text-right">
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-[#15302b]/50">رقم الحجز</span>
            <span className="font-display font-bold text-primary" dir="ltr">{booking.ref}</span>
          </div>
          <div className="mt-3 space-y-2.5 text-[13.5px]">
            <div className="flex justify-between gap-3"><span className="text-[#15302b]/50">الخدمة</span><span className="font-medium text-[#15302b]">{booking.service}</span></div>
            {booking.doctor && booking.doctor !== '—' && (
              <div className="flex justify-between gap-3"><span className="text-[#15302b]/50">الطبيب</span><span className="font-medium text-[#15302b]">{booking.doctor}</span></div>
            )}
            <div className="flex justify-between gap-3"><span className="text-[#15302b]/50">التاريخ</span><span className="font-medium text-[#15302b]">{formatDateAr(booking.date)}</span></div>
            <div className="flex justify-between gap-3"><span className="text-[#15302b]/50">الموعد</span><span className="font-medium text-[#15302b]" dir="ltr">{booking.time}</span></div>
            <div className="flex justify-between gap-3"><span className="text-[#15302b]/50">السعر</span><span className="font-display font-bold text-primary">{egyptian(booking.price)}</span></div>
          </div>
        </div>

        <p className="mt-4 text-[12.5px] text-[#15302b]/50 leading-relaxed">
          الحجز مسجّل في تقويم الاستقبال. للاستفسار اتصل على <span dir="ltr">+966 11 555 0100</span>.
        </p>

        <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
          <button onClick={onNew} className="flex-1 py-3 rounded-xl bg-primary text-[rgb(var(--color-bg))] text-sm font-display font-semibold">حجز آخر</button>
          <Link to="/" className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border border-primary/15 text-primary text-sm font-medium">
            <HomeIcon size={16} /> الرئيسية
          </Link>
        </div>
      </div>
    </div>
  )
}
