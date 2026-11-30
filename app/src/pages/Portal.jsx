import { useCallback, useEffect, useState } from 'react'
import {
  Ticket, CalendarDays, Stethoscope, FlaskConical, Receipt, LogOut, Loader2,
  Clock3, UserRound, Wallet, FileText, Paperclip,
  Bell } from 'lucide-react'
import { fmtMoney } from '../lib/settings'

async function req(method, url, body) {
  const res = await fetch(url, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  let data = null
  try { data = await res.json() } catch { /* empty */ }
  if (!res.ok) throw new Error((data && data.error) || `خطأ ${res.status}`)
  return data
}

const card = 'bg-white rounded-2xl shadow-[0_6px_24px_-12px_rgba(14,92,79,0.25)] border border-primary/8 p-5'
const inputCls = 'w-full rounded-xl border border-primary/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15 transition'

function SectionTitle({ icon: Icon, children }) {
  return (
    <h3 className="flex items-center gap-2 font-display font-bold text-primary mb-3">
      <Icon size={18} className="text-secondary" /> {children}
    </h3>
  )
}

function QueueHero({ queue }) {
  if (!queue) {
    return (
      <div className={card}>
        <SectionTitle icon={Ticket}>دورك الحالي</SectionTitle>
        <p className="text-sm text-primary/50">لا يوجد دور نشط لك اليوم. عند وصولك للمجمع سجّل وصولك عند الاستقبال لتحصل على رقمك.</p>
      </div>
    )
  }
  if (queue.pending) {
    return (
      <div className={card}>
        <SectionTitle icon={Ticket}>دورك الحالي</SectionTitle>
        <p className="text-sm text-primary/70">
          موعدك القادم: <b>{queue.specialty}</b> مع <b>{queue.doctor}</b> يوم <b>{queue.date}</b> الساعة <b>{queue.time}</b>.
        </p>
        <p className="text-sm text-primary/50 mt-1">سجّل وصولك عند الاستقبال يوم الموعد لتحصل على رقمك في الدور.</p>
      </div>
    )
  }
  return (
    <div className={`${card} !p-0 overflow-hidden`}>
      <div className="bg-primary text-white px-5 py-3 flex items-center justify-between">
        <span className="font-display font-bold flex items-center gap-2"><Ticket size={18} /> دورك الحالي — {queue.specialty}</span>
        <span className="text-white/70 text-xs">{queue.doctor} · {queue.date}</span>
      </div>
      <div className="grid grid-cols-3 divide-x divide-x-reverse divide-primary/10 text-center">
        <div className="py-5">
          <div className="text-4xl font-display font-black text-primary">{queue.number}</div>
          <div className="text-xs text-primary/60 mt-1 font-semibold">رقمك في الدور</div>
        </div>
        <div className="py-5">
          <div className="text-4xl font-display font-black text-secondary">{queue.serving || '—'}</div>
          <div className="text-xs text-primary/60 mt-1 font-semibold">الطبيب الآن مع رقم</div>
        </div>
        <div className="py-5">
          <div className="text-4xl font-display font-black text-amber-600">{queue.ahead}</div>
          <div className="text-xs text-primary/60 mt-1 font-semibold">{queue.ahead === 1 ? 'حالة قبلك' : 'حالات قبلك'}</div>
        </div>
      </div>
      {queue.ahead === 0 && queue.stage !== 'جاري' && (
        <div className="bg-emerald-50 text-emerald-800 text-center text-sm font-bold py-2.5">أنت التالي — استعد من فضلك</div>
      )}
      {queue.stage === 'جاري' && (
        <div className="bg-emerald-600 text-white text-center text-sm font-bold py-2.5">الطبيب معك الآن</div>
      )}
    </div>
  )
}

export default function Portal() {
  const [data, setData] = useState(null)
  const [checking, setChecking] = useState(true)
  const [form, setForm] = useState({ phone: '', mrn: '' })
  const [candidates, setCandidates] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => req('GET', '/api/portal/me'), [])
  useEffect(() => {
    load().then(setData).catch(() => setData(null)).finally(() => setChecking(false))
  }, [load])

  // live queue refresh every 30s
  const mrn = data && data.profile ? data.profile.mrn : null
  useEffect(() => {
    if (!mrn) return
    const t = setInterval(() => load().then(setData).catch(() => {}), 30000)
    return () => clearInterval(t)
  }, [mrn, load])

  async function doLogin(payload) {
    setBusy(true); setErr('')
    try {
      const res = await req('POST', '/api/portal/login', payload)
      if (res && res.needPick) { setCandidates(res.candidates || []); return }
      setCandidates(null)
      setData(await load())
    } catch (ex) { setErr(ex.message) } finally { setBusy(false) }
  }
  async function login(e) {
    if (e && e.preventDefault) e.preventDefault()
    await doLogin({ phone: form.phone, mrn: form.mrn })
  }
  function pick(mrn) {
    setForm((f) => ({ ...f, mrn }))
    doLogin({ phone: form.phone, mrn })
  }
  async function logout() {
    await req('POST', '/api/portal/logout').catch(() => {})
    setData(null); setForm({ phone: '', mrn: '' }); setCandidates(null)
  }

  if (checking) return <div className="min-h-[50vh] grid place-items-center text-primary"><Loader2 className="animate-spin" size={30} /></div>

  if (!data) {
    return (
      <div className="max-w-md mx-auto py-10">
        <div className={card}>
          <div className="text-center mb-5">
            <div className="w-14 h-14 rounded-2xl bg-primary/8 text-primary grid place-items-center mx-auto mb-3"><UserRound size={26} /></div>
            <h2 className="font-display font-black text-primary text-xl">بوابة المريض</h2>
            <p className="text-sm text-primary/50 mt-1">ادخل برقم جوالك لمتابعة دورك ومواعيدك ونتائجك وفواتيرك</p>
          </div>
          <form onSubmit={login} className="space-y-3">
            <div>
              <span className="block text-xs font-semibold text-primary/70 mb-1">رقم الجوال</span>
              <input dir="ltr" className={inputCls} placeholder="05xxxxxxxx" value={form.phone} inputMode="tel"
                onChange={(e) => { setForm({ phone: e.target.value, mrn: '' }); setCandidates(null) }} required />
            </div>
            {candidates && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-primary/70">الرقم مسجل لأكثر من ملف — اختر ملفك:</p>
                <div className="rounded-xl border border-primary/10 divide-y divide-primary/5 overflow-hidden">
                  {candidates.map((c) => (
                    <button key={c.mrn} type="button" onClick={() => pick(c.mrn)}
                      className={`w-full text-right px-3 py-2 hover:bg-primary/5 ${form.mrn === c.mrn ? 'bg-primary/8' : ''}`}>
                      <div className="text-sm font-semibold text-primary">{c.name}</div>
                      <div className="text-[11px] text-primary/50"><span className="font-mono">{c.mrn}</span>{c.nationalId ? <> · هوية <span dir="ltr">{c.nationalId}</span></> : null}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {err && <div className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2 font-semibold">{err}</div>}
            <button disabled={busy} className="w-full py-3 rounded-xl bg-primary text-white font-display font-bold hover:bg-primary/90 transition disabled:opacity-50">
              {busy ? 'جاري الدخول...' : 'دخول'}
            </button>
            <p className="text-[11px] text-primary/45 leading-relaxed text-center">نسخة تجريبية: الدخول برقم الجوال فقط — في التشغيل الحقيقي يُضاف رمز تحقق يُرسل برسالة نصية.</p>
          </form>
        </div>
      </div>
    )
  }

  const { profile, queue, appointments, visits, orders, invoices, totals, notifications = [] } = data
  return (
    <div className="max-w-4xl mx-auto py-8 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display font-black text-primary text-2xl">أهلاً {profile.name}</h2>
          <p className="text-xs text-primary/50 mt-0.5">ملف رقم {profile.mrn}{profile.nationalId ? ` · الهوية ${profile.nationalId}` : ''}{profile.insurer ? ` · التأمين: ${profile.insurer}` : ''}</p>
        </div>
        <button onClick={logout} className="inline-flex items-center gap-1.5 text-sm font-bold text-primary/60 hover:text-red-600 transition">
          <LogOut size={16} /> خروج
        </button>
      </div>

      <QueueHero queue={queue} />

      <div className={card}>
        <SectionTitle icon={Bell}>رسائلك ({notifications.length})</SectionTitle>
        {notifications.length === 0 ? (
          <div className="text-sm text-primary/50">لا توجد رسائل بعد — تصلك هنا رسائل تأكيد الحجز والتذكير والنتائج (محاكاة).</div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pe-1">
            {notifications.map((n) => (
              <div key={n.id} className="rounded-xl bg-primary/[0.04] border border-primary/10 p-3">
                <div className="flex items-center gap-2 flex-wrap text-[11px]">
                  <span className={`font-bold ${n.channel === 'واتساب' ? 'text-emerald-700' : 'text-sky-700'}`}>{n.channel}</span>
                  <span className="text-primary/50">{n.step}</span>
                  <span className="text-primary/30 ms-auto" dir="ltr">{String(n.createdAt || '').slice(0, 16).replace('T', ' ')}</span>
                </div>
                <div className="text-[13px] text-primary/80 mt-1 leading-relaxed">{n.text}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <div className={card}>
          <SectionTitle icon={Wallet}>إجمالي فواتيرك</SectionTitle>
          <div className="text-2xl font-display font-black text-primary">{fmtMoney(totals.total)}</div>
          <div className="text-xs text-primary/50 mt-1">{totals.count} فاتورة</div>
        </div>
        <div className={card}>
          <SectionTitle icon={Receipt}>المدفوع</SectionTitle>
          <div className="text-2xl font-display font-black text-emerald-700">{fmtMoney(totals.paid)}</div>
        </div>
        <div className={card}>
          <SectionTitle icon={Receipt}>المتبقي عليك</SectionTitle>
          <div className={`text-2xl font-display font-black ${totals.outstanding ? 'text-red-600' : 'text-primary'}`}>{fmtMoney(totals.outstanding)}</div>
        </div>
      </div>

      <div className={card}>
        <SectionTitle icon={CalendarDays}>مواعيدك</SectionTitle>
        {appointments.length === 0 && <p className="text-sm text-primary/40">لا توجد مواعيد مسجلة.</p>}
        <div className="space-y-2">
          {appointments.map((b) => (
            <div key={b.ref} className="flex items-center justify-between gap-3 rounded-xl bg-primary/3 px-3 py-2.5">
              <div>
                <div className="text-sm font-bold text-primary">{b.clinic}{b.doctor ? ` — ${b.doctor}` : ''}</div>
                <div className="text-xs text-primary/50 mt-0.5 flex items-center gap-1"><Clock3 size={12} /> {b.date} · {b.time} · {b.ref}</div>
              </div>
              <div className="flex items-center gap-2">
                {b.reminder && <span className="text-[10px] font-bold text-primary/40">تذكير: {b.reminder}</span>}
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${b.status === 'مؤكد' ? 'bg-sky-50 text-sky-700' : b.status === 'تمت' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{b.status}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={card}>
        <SectionTitle icon={FlaskConical}>نتائج التحاليل والأشعة</SectionTitle>
        {orders.length === 0 && <p className="text-sm text-primary/40">لا توجد نتائج بعد.</p>}
        <div className="space-y-2">
          {orders.map((o) => (
            <div key={o.orderNo} className="rounded-xl bg-primary/3 px-3 py-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm font-bold text-primary">{o.test}{o.bodyPart ? ` — ${o.bodyPart}` : ''}</div>
                <div className="text-xs text-primary/50">{o.date}</div>
              </div>
              {o.result && <div className="mt-1.5 text-xs bg-emerald-50/60 text-emerald-900 rounded-lg px-3 py-2">النتيجة: {o.result}</div>}
              {o.attachmentData && (
                <a href={o.attachmentData} target="_blank" rel="noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-secondary hover:underline">
                  <Paperclip size={12} /> {o.attachmentName || 'عرض المرفق'}
                </a>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className={card}>
        <SectionTitle icon={Stethoscope}>زياراتك السابقة</SectionTitle>
        {visits.length === 0 && <p className="text-sm text-primary/40">لا توجد زيارات سابقة.</p>}
        <div className="space-y-2">
          {visits.map((v) => (
            <div key={v.visitId} className="rounded-xl bg-primary/3 px-3 py-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm font-bold text-primary">{v.specialty} — {v.doctor}</div>
                <div className="text-xs text-primary/50">{v.date}</div>
              </div>
              {v.complaint && <div className="text-xs text-primary/60 mt-1">الشكوى: {v.complaint}</div>}
              {v.diagnosis && <div className="text-xs text-primary/60 mt-0.5">التشخيص: {v.diagnosis}</div>}
            </div>
          ))}
        </div>
      </div>

      <div className={card}>
        <SectionTitle icon={FileText}>فواتيرك</SectionTitle>
        {invoices.length === 0 && <p className="text-sm text-primary/40">لا توجد فواتير.</p>}
        <div className="space-y-2">
          {invoices.map((i) => (
            <div key={i.id} className="flex items-center justify-between gap-3 rounded-xl bg-primary/3 px-3 py-2.5">
              <div>
                <div className="text-sm font-bold text-primary">{i.id}{i.insurer ? ` · ${i.insurer}` : ' · نقدي'}</div>
                {!!(i.insurer && i.insurer !== 'نقدي') && (
                  <div className="text-[11px] text-sky-700 mt-0.5">
                    التأمين يغطي {fmtMoney(Number(i.insurerShare) || Math.round(Number(i.total) * (Number(i.coveragePct) || 80)) / 100)} · عليك {fmtMoney(Number(i.patientShare) || (Number(i.total) - Math.round(Number(i.total) * (Number(i.coveragePct) || 80)) / 100))}
                  </div>
                )}
                <div className="text-xs text-primary/50 mt-0.5">{i.date}{i.status === 'مدفوعة' ? ` · سداد: ${i.payMethod === 'بنكي' ? `بطاقة ${i.cardBrand || ''} ****${i.cardLast4 || ''}` : 'نقدي'}` : ''}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-primary">{fmtMoney(i.total)}</span>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${i.status === 'مدفوعة' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>{i.status}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
