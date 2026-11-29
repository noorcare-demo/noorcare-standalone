import { Link } from 'react-router-dom'
import { ScanLine, CalendarCheck, ClipboardCheck, AlertCircle } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import { RADIOLOGY_TESTS, egyptian } from '../data/clinic'

export default function Radiology() {
  return (
    <div>
      <PageHeader
        eyebrow="الأشعة"
        title="تشخيص أدق بصورة أوضح"
        subtitle="أشعة عادية وسونار وأشعة مقطعية ورنين مغناطيسي، بقراءة أخصائي في نفس اليوم."
      >
        <Link to="/book?cat=radiology"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary text-[rgb(var(--color-bg))] text-sm font-display font-semibold">
          <CalendarCheck size={17} /> احجز أشعة
        </Link>
      </PageHeader>

      <section className="max-w-5xl mx-auto px-5 md:px-8 py-10 md:py-14">
        <div className="rounded-3xl bg-white border border-primary/10 overflow-hidden">
          <div className="flex items-center gap-3 px-5 md:px-7 py-4 bg-primary/[0.05] border-b border-primary/10">
            <span className="grid place-items-center w-10 h-10 rounded-xl bg-primary/10 text-primary"><ScanLine size={19} /></span>
            <h2 className="font-display font-bold text-primary">قائمة الأشعة والأسعار</h2>
          </div>

          <div className="hidden sm:grid grid-cols-[1.6fr_0.9fr_1.2fr] gap-3 px-7 py-3 text-[11.5px] text-[#15302b]/45 border-b border-primary/8">
            <span>الفحص</span><span>السعر</span><span>التحضير</span>
          </div>

          <ul>
            {RADIOLOGY_TESTS.map((t) => (
              <li key={t.name}
                className="grid sm:grid-cols-[1.6fr_0.9fr_1.2fr] gap-1 sm:gap-3 px-5 md:px-7 py-4 border-b border-primary/8 last:border-0 text-sm hover:bg-primary/[0.02] transition-colors">
                <span className="font-medium text-[#15302b]">{t.name}</span>
                <span className="font-display font-bold text-primary">{egyptian(t.price)}</span>
                <span className="text-[12.5px] text-[#15302b]/55">{t.note}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-5 grid sm:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white border border-primary/10 p-5">
            <p className="flex items-center gap-2 font-display font-bold text-primary text-[15px]"><ClipboardCheck size={17} /> تعليمات التحضير</p>
            <ul className="mt-2 space-y-1.5 text-[13.5px] text-[#15302b]/65 leading-relaxed">
              <li>أشعة البطن والسونار: صيام 6 ساعات مع شرب ماء قبل الفحص.</li>
              <li>الأشعة المقطعية بالصبغة: صيام 4 ساعات وإحضار وظائف كلى حديثة.</li>
              <li>الرنين المغناطيسي: إبلاغ الفني عن أي شرائح أو معادن بالجسم.</li>
            </ul>
          </div>
          <div className="rounded-2xl bg-secondary/12 border border-secondary/25 p-5">
            <p className="flex items-center gap-2 font-display font-bold text-[#8a6d12] text-[15px]"><AlertCircle size={17} /> تنبيه</p>
            <p className="mt-2 text-[13.5px] text-[#15302b]/70 leading-relaxed">
              السيدات الحوامل يُرجى إبلاغ فريق الأشعة قبل أي فحص، لتحديد الفحص البديل المناسب.
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-center">
          <Link to="/book?cat=radiology"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary text-[rgb(var(--color-bg))] text-sm font-display font-semibold">
            <CalendarCheck size={18} /> احجز أشعة الآن
          </Link>
        </div>
      </section>
    </div>
  )
}
