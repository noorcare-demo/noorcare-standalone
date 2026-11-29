import { useState } from 'react'
import { Phone, Mail, MapPin, Clock, Send, CheckCircle2, Loader2 } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import { CLINIC } from '../data/clinic'
import { db } from '../lib/api'


export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', message: '' })
  const [state, setState] = useState('idle') // idle | sending | done
  const [error, setError] = useState('')

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setError('يرجى إكمال الاسم والبريد والرسالة.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('صيغة البريد الإلكتروني غير صحيحة.')
      return
    }
    setState('sending')
    try {
      await db.insert('messages', {
        name: form.name.trim(),
        email: form.email.trim(),
        message: form.message.trim(),
        sentAt: new Date().toISOString(),
        status: 'جديدة',
      })
      setState('done')
    } catch (err) {
      setState('idle')
      setError('تعذّر إرسال الرسالة الآن، يرجى المحاولة مرة أخرى أو الاتصال بنا.')
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="تواصل معنا"
        title="يسعدنا أن نسمع منك"
        subtitle="لأي استفسار عن المواعيد أو الأسعار أو التأمين، أرسل لنا رسالة وسيرد فريق الاستقبال خلال ساعات العمل."
      />

      <section className="max-w-7xl mx-auto px-5 md:px-8 py-10 md:py-14 grid lg:grid-cols-[1.2fr_1fr] gap-6">
        <div className="rounded-3xl bg-white border border-primary/10 p-6 md:p-8">
          {state === 'done' ? (
            <div className="text-center py-10">
              <span className="grid place-items-center w-16 h-16 rounded-full bg-primary/8 text-primary mx-auto">
                <CheckCircle2 size={30} />
              </span>
              <h2 className="mt-5 font-display font-bold text-xl text-primary">وصلتنا رسالتك</h2>
              <p className="mt-2 text-[14px] text-[#15302b]/65 leading-relaxed">
                شكرًا {form.name}، سيتواصل معك فريق الاستقبال قريبًا على {form.email}.
              </p>
              <button onClick={() => { setForm({ name: '', email: '', message: '' }); setState('idle') }}
                className="mt-6 px-5 py-2.5 rounded-xl bg-primary/8 text-primary text-sm font-medium">
                إرسال رسالة أخرى
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <h2 className="font-display font-bold text-lg text-primary">أرسل رسالة</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="block text-[12.5px] text-[#15302b]/60 mb-1.5">الاسم</span>
                  <input value={form.name} onChange={set('name')} placeholder="اسمك الكامل"
                    className="w-full px-4 py-3 rounded-xl bg-primary/[0.04] border border-primary/12 text-sm outline-none focus:border-primary/40 focus:bg-white transition-colors" />
                </label>
                <label className="block">
                  <span className="block text-[12.5px] text-[#15302b]/60 mb-1.5">البريد الإلكتروني</span>
                  <input value={form.email} onChange={set('email')} type="email" dir="ltr" placeholder="name@example.com"
                    className="w-full px-4 py-3 rounded-xl bg-primary/[0.04] border border-primary/12 text-sm outline-none focus:border-primary/40 focus:bg-white transition-colors" />
                </label>
              </div>
              <label className="block">
                <span className="block text-[12.5px] text-[#15302b]/60 mb-1.5">الرسالة</span>
                <textarea value={form.message} onChange={set('message')} rows={5} placeholder="اكتب استفسارك هنا…"
                  className="w-full px-4 py-3 rounded-xl bg-primary/[0.04] border border-primary/12 text-sm outline-none focus:border-primary/40 focus:bg-white transition-colors resize-none" />
              </label>

              {error && <p className="text-[13px] text-[#b3261e] bg-[#b3261e]/8 rounded-xl px-3 py-2">{error}</p>}

              <button type="submit" disabled={state === 'sending'}
                className="flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-xl bg-primary text-[rgb(var(--color-bg))] text-sm font-display font-semibold disabled:opacity-60">
                {state === 'sending' ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
                {state === 'sending' ? 'جارٍ الإرسال…' : 'إرسال الرسالة'}
              </button>
            </form>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-3xl bg-[#0B2E28] text-[rgb(var(--color-bg))] p-6">
            <h3 className="font-display font-bold text-lg">بيانات التواصل</h3>
            <div className="mt-4 space-y-3.5 text-sm">
              <a href={`tel:${CLINIC.phoneHref}`} className="flex items-center gap-3 hover:text-secondary transition-colors" dir="ltr">
                <span className="grid place-items-center w-9 h-9 rounded-xl bg-[rgb(var(--color-bg))]/10 shrink-0"><Phone size={16} /></span>
                {CLINIC.phone}
              </a>
              <a href={`mailto:${CLINIC.email}`} className="flex items-center gap-3 break-all hover:text-secondary transition-colors">
                <span className="grid place-items-center w-9 h-9 rounded-xl bg-[rgb(var(--color-bg))]/10 shrink-0"><Mail size={16} /></span>
                {CLINIC.email}
              </a>
              <p className="flex items-center gap-3">
                <span className="grid place-items-center w-9 h-9 rounded-xl bg-[rgb(var(--color-bg))]/10 shrink-0"><MapPin size={16} /></span>
                {CLINIC.address}
              </p>
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-primary/10 p-6">
            <h3 className="font-display font-bold text-lg text-primary flex items-center gap-2"><Clock size={18} /> مواعيد العمل</h3>
            <ul className="mt-4 space-y-3">
              {CLINIC.hours.map((h) => (
                <li key={h.label} className="flex items-center justify-between gap-3 text-sm border-b border-primary/8 pb-2.5 last:border-0">
                  <span className="text-[#15302b]/55">{h.label}</span>
                  <span className="font-medium text-[#15302b]">{h.value}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  )
}
