import { Link } from 'react-router-dom'
import { ArrowLeft, CalendarCheck, ShieldCheck, Clock } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import { SPECIALTIES, egyptian, CLINIC } from '../data/clinic'

const INSURERS = ['التعاونية', 'بوبا العربية', 'ميدغلف', 'ملاذ', 'الراجحي تكافل']

export default function Clinics() {
  return (
    <div>
      <PageHeader
        eyebrow="العيادات"
        title="تسع تخصصات، فريق واحد"
        subtitle="كل عيادة بمواعيد ثابتة وسعر معلن قبل الحجز. اختر التخصص واحجز في أقل من دقيقة."
      >
        <div className="flex flex-wrap gap-2">
          {INSURERS.map((i) => (
            <span key={i} className="px-3 py-1.5 rounded-full bg-primary/8 text-primary text-[12px] flex items-center gap-1.5">
              <ShieldCheck size={13} /> {i}
            </span>
          ))}
        </div>
      </PageHeader>

      <section className="max-w-7xl mx-auto px-5 md:px-8 py-10 md:py-14">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {SPECIALTIES.map((sp, i) => {
            const Icon = sp.icon
            return (
              <article key={sp.id}
                className="bg-white rounded-3xl border border-primary/10 p-6 flex flex-col hover:border-primary/30 hover:shadow-[0_26px_45px_-32px_rgba(14,92,79,0.7)] transition-all rise"
                style={{ animationDelay: `${i * 40}ms` }}>
                <div className="flex items-start justify-between gap-3">
                  <span className="grid place-items-center w-12 h-12 rounded-2xl bg-primary/8 text-primary">
                    <Icon size={22} strokeWidth={1.7} />
                  </span>
                  <span className="text-[11px] px-2.5 py-1 rounded-full bg-secondary/12 text-[#8a6d12]">{sp.days}</span>
                </div>
                <h2 className="mt-4 font-display font-bold text-lg text-[#15302b]">{sp.name}</h2>
                <p className="mt-1.5 text-[13px] text-[#15302b]/60 leading-relaxed flex-1">{sp.desc}</p>

                <div className="mt-4 rounded-2xl bg-primary/[0.04] p-3">
                  <p className="text-[13px] font-semibold text-[#15302b]">{sp.doctor}</p>
                  <p className="text-[11.5px] text-[#15302b]/55">{sp.title}</p>
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-[#15302b]/45">سعر الكشف</p>
                    <p className="font-display font-bold text-primary">{egyptian(sp.price)}</p>
                  </div>
                  <Link to={`/book?cat=clinic&id=${sp.id}`}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-[rgb(var(--color-bg))] text-[13px] font-display font-semibold hover:bg-[#0b4a40] transition-colors">
                    <CalendarCheck size={15} /> احجز
                  </Link>
                </div>
              </article>
            )
          })}
        </div>

        <div className="mt-10 rounded-3xl bg-[#0B2E28] text-[rgb(var(--color-bg))] p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="flex items-start gap-3">
            <Clock size={22} className="text-secondary mt-0.5" />
            <div>
              <h3 className="font-display font-bold text-lg">مواعيد العيادات</h3>
              <p className="text-[13px] text-[rgb(var(--color-bg))]/65 mt-1">
                {CLINIC.hours[0].label}: {CLINIC.hours[0].value} — الجمعة إجازة.
              </p>
            </div>
          </div>
          <Link to="/book" className="flex items-center gap-2 px-5 py-3 rounded-xl bg-secondary text-[#2a2107] text-sm font-display font-bold shrink-0">
            احجز موعد <ArrowLeft size={16} />
          </Link>
        </div>
      </section>
    </div>
  )
}
