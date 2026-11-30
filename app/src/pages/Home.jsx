import { Link } from 'react-router-dom'
import { CalendarCheck, FlaskConical, ScanLine, ArrowLeft, Clock, Phone, MapPin, Check } from 'lucide-react'
import { useClinic } from '../lib/clinic'
import { CLINIC, SPECIALTIES, STATS, WHY_US, LAB_TESTS, RADIOLOGY_TESTS, HERO_IMAGE, egyptian } from '../data/clinic'

export default function Home() {
  const c = useClinic()
  return (
    <div>
      {/* HERO */}
      <section className="paper">
        <div className="max-w-7xl mx-auto px-5 md:px-8 pt-8 md:pt-14 pb-10 md:pb-16 grid lg:grid-cols-[1.05fr_1fr] gap-10 lg:gap-14 items-center">
          <div className="rise">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/8 text-primary text-xs font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
              {c.name} · الرياض
            </span>
            <h1 className="mt-5 font-display font-bold text-[2rem] leading-[1.25] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.2] text-primary">
              {c.name}
              <span className="block mt-2 text-[#15302b] text-[1.35rem] sm:text-3xl lg:text-[2.4rem]">
                {c.tagline}
              </span>
            </h1>
            <p className="mt-5 text-[#15302b]/70 text-[15px] md:text-base leading-relaxed max-w-xl">
              تسع عيادات تخصصية، معمل تحاليل، وقسم أشعة حديث — احجز موعدك في دقيقة، واعرف السعر قبل الزيارة.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/book?cat=clinic"
                className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary text-[rgb(var(--color-bg))] font-display font-semibold text-sm hover:bg-[#0b4a40] transition-colors shadow-[0_14px_30px_-18px_rgba(14,92,79,1)]">
                <CalendarCheck size={18} /> احجز كشف
              </Link>
              <Link to="/book?cat=lab"
                className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-primary border border-primary/15 font-display font-semibold text-sm hover:border-primary/40 transition-colors">
                <FlaskConical size={18} /> احجز تحاليل
              </Link>
              <Link to="/book?cat=radiology"
                className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-primary border border-primary/15 font-display font-semibold text-sm hover:border-primary/40 transition-colors">
                <ScanLine size={18} /> احجز أشعة
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-[#15302b]/60">
              <span className="flex items-center gap-1.5"><Check size={15} className="text-primary" /> تأكيد فوري للحجز</span>
              <span className="flex items-center gap-1.5"><Check size={15} className="text-primary" /> خمس شركات تأمين معتمدة</span>
              <span className="flex items-center gap-1.5"><Check size={15} className="text-primary" /> معمل وأشعة في نفس المكان</span>
            </div>
          </div>

          <div className="relative rise" style={{ animationDelay: '120ms' }}>
            <div className="absolute -inset-4 rounded-[42px] bg-gradient-to-tr from-primary/12 via-secondary/10 to-transparent blur-2xl" />
            <div className="relative arch overflow-hidden bg-primary/5 shadow-[0_30px_60px_-40px_rgba(14,92,79,0.9)]">
              <img src={HERO_IMAGE} alt={c.name}
                className="w-full h-[280px] sm:h-[360px] lg:h-[440px] object-cover" />
            </div>
            <div className="absolute -bottom-5 left-4 md:left-8 bg-[rgb(var(--color-bg))] rounded-2xl shadow-xl border border-primary/10 px-4 py-3 flex items-center gap-3">
              <span className="grid place-items-center w-10 h-10 rounded-xl bg-secondary/15 text-[#8a6d12]">
                <Clock size={18} />
              </span>
              <div className="text-[12px] leading-tight">
                <p className="font-display font-bold text-primary">السبت – الخميس</p>
                <p className="text-[#15302b]/60">9 ص – 12 م و2 م – 6 م</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* STATS */}
      <section className="max-w-7xl mx-auto px-5 md:px-8 -mt-2">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-px rounded-3xl overflow-hidden bg-primary/10 border border-primary/10">
          {STATS.map((s) => (
            <div key={s.label} className="bg-[rgb(var(--color-bg))] px-5 py-6 text-center">
              <p className="font-display font-bold text-2xl md:text-3xl text-primary">{s.value}</p>
              <p className="mt-1 text-[12.5px] text-[#15302b]/60">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SPECIALTIES */}
      <section className="max-w-7xl mx-auto px-5 md:px-8 mt-16 md:mt-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-secondary font-display font-bold text-sm">عياداتنا</p>
            <h2 className="font-display font-bold text-2xl md:text-4xl text-primary mt-1">تسع تخصصات تحت سقف واحد</h2>
            <p className="mt-3 text-[#15302b]/65 max-w-xl text-[15px]">اختر التخصص، اعرف الطبيب والسعر، ثم احجز الموعد المناسب لك.</p>
          </div>
          <Link to="/clinics" className="flex items-center gap-2 text-sm font-medium text-primary hover:gap-3 transition-all">
            كل العيادات <ArrowLeft size={16} />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {SPECIALTIES.map((sp, i) => {
            const Icon = sp.icon
            return (
              <div key={sp.id}
                className="group bg-white rounded-3xl border border-primary/10 p-5 flex flex-col hover:border-primary/30 hover:shadow-[0_24px_40px_-30px_rgba(14,92,79,0.7)] transition-all rise"
                style={{ animationDelay: `${i * 45}ms` }}>
                <div className="flex items-start justify-between">
                  <span className="grid place-items-center w-12 h-12 rounded-2xl bg-primary/8 text-primary group-hover:bg-primary group-hover:text-[rgb(var(--color-bg))] transition-colors">
                    <Icon size={22} strokeWidth={1.7} />
                  </span>
                  <span className="text-[11px] px-2.5 py-1 rounded-full bg-secondary/12 text-[#8a6d12]">{sp.days}</span>
                </div>
                <h3 className="mt-4 font-display font-bold text-lg text-[#15302b]">{sp.name}</h3>
                <p className="mt-1 text-[13px] text-[#15302b]/60 leading-relaxed flex-1">{sp.desc}</p>
                <div className="mt-4 flex items-center justify-between border-t border-primary/10 pt-3">
                  <div>
                    <p className="text-[13px] font-semibold text-primary">{sp.doctor}</p>
                    <p className="text-[11.5px] text-[#15302b]/50">{sp.title}</p>
                  </div>
                  <p className="font-display font-bold text-primary text-sm">{egyptian(sp.price)}</p>
                </div>
                <Link to={`/book?cat=clinic&id=${sp.id}`}
                  className="mt-4 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-primary/6 text-primary text-[13px] font-display font-semibold hover:bg-primary hover:text-[rgb(var(--color-bg))] transition-colors">
                  احجز الآن <ArrowLeft size={15} />
                </Link>
              </div>
            )
          })}
        </div>
      </section>

      {/* LAB + RADIOLOGY */}
      <section className="max-w-7xl mx-auto px-5 md:px-8 mt-16 md:mt-24 grid lg:grid-cols-2 gap-5">
        <div className="rounded-3xl bg-primary text-[rgb(var(--color-bg))] p-6 md:p-8 flex flex-col">
          <div className="flex items-center gap-3">
            <span className="grid place-items-center w-12 h-12 rounded-2xl bg-[rgb(var(--color-bg))]/12"><FlaskConical size={22} /></span>
            <div>
              <h3 className="font-display font-bold text-xl">المعمل</h3>
              <p className="text-[12px] text-[rgb(var(--color-bg))]/60">يوميًا من 8 ص إلى 8 م</p>
            </div>
          </div>
          <ul className="mt-6 space-y-3 flex-1">
            {LAB_TESTS.slice(0, 4).map((t) => (
              <li key={t.name} className="flex items-center justify-between gap-3 text-sm border-b border-dashed border-[rgb(var(--color-bg))]/15 pb-2.5 last:border-0">
                <span className="text-[rgb(var(--color-bg))]/85">{t.name}</span>
                <span className="font-display font-semibold text-secondary">{egyptian(t.price)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to="/lab" className="flex-1 min-w-[120px] text-center py-2.5 rounded-xl border border-[rgb(var(--color-bg))]/25 text-sm font-medium hover:bg-[rgb(var(--color-bg))]/10 transition-colors">الأسعار كاملة</Link>
            <Link to="/book?cat=lab" className="flex-1 min-w-[120px] text-center py-2.5 rounded-xl bg-secondary text-[#2a2107] text-sm font-display font-bold">احجز تحليل</Link>
          </div>
        </div>

        <div className="rounded-3xl bg-[#0B2E28] text-[rgb(var(--color-bg))] p-6 md:p-8 flex flex-col">
          <div className="flex items-center gap-3">
            <span className="grid place-items-center w-12 h-12 rounded-2xl bg-[rgb(var(--color-bg))]/12"><ScanLine size={22} /></span>
            <div>
              <h3 className="font-display font-bold text-xl">الأشعة</h3>
              <p className="text-[12px] text-[rgb(var(--color-bg))]/60">أشعة عادية وسونار ومقطعية ورنين</p>
            </div>
          </div>
          <ul className="mt-6 space-y-3 flex-1">
            {RADIOLOGY_TESTS.slice(0, 4).map((t) => (
              <li key={t.name} className="flex items-center justify-between gap-3 text-sm border-b border-dashed border-[rgb(var(--color-bg))]/15 pb-2.5 last:border-0">
                <span className="text-[rgb(var(--color-bg))]/85">{t.name}</span>
                <span className="font-display font-semibold text-secondary">{egyptian(t.price)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to="/radiology" className="flex-1 min-w-[120px] text-center py-2.5 rounded-xl border border-[rgb(var(--color-bg))]/25 text-sm font-medium hover:bg-[rgb(var(--color-bg))]/10 transition-colors">الأسعار كاملة</Link>
            <Link to="/book?cat=radiology" className="flex-1 min-w-[120px] text-center py-2.5 rounded-xl bg-secondary text-[#2a2107] text-sm font-display font-bold">احجز أشعة</Link>
          </div>
        </div>
      </section>

      {/* WHY US */}
      <section className="max-w-7xl mx-auto px-5 md:px-8 mt-16 md:mt-24">
        <div className="rounded-[32px] bg-white border border-primary/10 p-6 md:p-10">
          <div className="grid lg:grid-cols-[0.9fr_1.4fr] gap-8">
            <div>
              <p className="text-secondary font-display font-bold text-sm">ليه {c.brand}؟</p>
              <h2 className="font-display font-bold text-2xl md:text-3xl text-primary mt-2 leading-snug">
                لأن الزيارة الطبية تبدأ بالطمأنينة
              </h2>
              <p className="mt-4 text-[#15302b]/65 text-[15px] leading-relaxed">
                من الاستقبال إلى النتيجة، كل خطوة مصممة لتكون واضحة وسريعة — بلا انتظار طويل ولا تفاصيل مبهمة.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              {WHY_US.map((w, i) => (
                <div key={w.title} className="rounded-2xl bg-primary/[0.04] p-4">
                  <span className="font-display font-bold text-secondary text-sm">{String(i + 1).padStart(2, '0')}</span>
                  <h3 className="font-display font-semibold text-[15px] mt-1 text-[#15302b]">{w.title}</h3>
                  <p className="text-[13px] text-[#15302b]/60 mt-1 leading-relaxed">{w.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* HOURS + CONTACT */}
      <section className="max-w-7xl mx-auto px-5 md:px-8 mt-10">
        <div className="grid md:grid-cols-2 gap-5">
          <div className="rounded-3xl border border-primary/10 bg-white p-6">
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
          <div className="rounded-3xl bg-primary/[0.06] border border-primary/10 p-6">
            <h3 className="font-display font-bold text-lg text-primary flex items-center gap-2"><Phone size={18} /> تواصل معنا</h3>
            <div className="mt-4 space-y-3 text-sm">
              <a href={`tel:${CLINIC.phoneHref}`} className="flex items-center gap-2 text-[#15302b] hover:text-primary" dir="ltr">
                <Phone size={15} className="text-primary" /> {CLINIC.phone}
              </a>
              <p className="flex items-center gap-2 text-[#15302b]/75"><MapPin size={15} className="text-primary" /> {CLINIC.address}</p>
              <p className="text-[13px] text-[#15302b]/60 leading-relaxed">
                الحجز الإلكتروني متاح على مدار اليوم، ويؤكد فريق الاستقبال الموعد خلال ساعات العمل.
              </p>
            </div>
            <Link to="/contact" className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-[rgb(var(--color-bg))] text-sm font-medium">
              أرسل رسالة <ArrowLeft size={15} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
