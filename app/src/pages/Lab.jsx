import { Link } from 'react-router-dom'
import { FlaskConical, Info, CalendarCheck, Sun } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import { LAB_TESTS, egyptian } from '../data/clinic'

export default function Lab() {
  return (
    <div>
      <PageHeader
        eyebrow="المعمل"
        title="تحاليل دقيقة في نفس اليوم"
        subtitle="نتائج أغلب التحاليل تُسلَّم في نفس اليوم، والسحب متاح يوميًا من 8 ص إلى 8 م."
      >
        <Link to="/book?cat=lab"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary text-[rgb(var(--color-bg))] text-sm font-display font-semibold">
          <CalendarCheck size={17} /> احجز تحليل
        </Link>
      </PageHeader>

      <section className="max-w-5xl mx-auto px-5 md:px-8 py-10 md:py-14">
        <div className="rounded-3xl bg-white border border-primary/10 overflow-hidden">
          <div className="flex items-center gap-3 px-5 md:px-7 py-4 bg-primary/[0.05] border-b border-primary/10">
            <span className="grid place-items-center w-10 h-10 rounded-xl bg-primary/10 text-primary"><FlaskConical size={19} /></span>
            <h2 className="font-display font-bold text-primary">قائمة التحاليل والأسعار</h2>
          </div>

          <div className="hidden sm:grid grid-cols-[1.6fr_0.9fr_1fr] gap-3 px-7 py-3 text-[11.5px] text-[#15302b]/45 border-b border-primary/8">
            <span>التحليل</span><span>السعر</span><span>ملاحظات</span>
          </div>

          <ul>
            {LAB_TESTS.map((t) => (
              <li key={t.name}
                className="grid sm:grid-cols-[1.6fr_0.9fr_1fr] gap-1 sm:gap-3 px-5 md:px-7 py-4 border-b border-primary/8 last:border-0 text-sm hover:bg-primary/[0.02] transition-colors">
                <span className="font-medium text-[#15302b]">{t.name}</span>
                <span className="font-display font-bold text-primary">{egyptian(t.price)}</span>
                <span className="text-[12.5px] text-[#15302b]/55">{t.note}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-5 grid sm:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-secondary/12 border border-secondary/25 p-5">
            <p className="flex items-center gap-2 font-display font-bold text-[#8a6d12] text-[15px]"><Sun size={17} /> ملاحظة الصيام</p>
            <p className="mt-2 text-[13.5px] text-[#15302b]/70 leading-relaxed">
              يُرجى الصيام من 8 إلى 12 ساعة قبل تحاليل السكر والدهون، مع السماح بشرب الماء. يُفضّل الحضور في الصباح.
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-primary/10 p-5">
            <p className="flex items-center gap-2 font-display font-bold text-primary text-[15px]"><Info size={17} /> قبل التحليل</p>
            <ul className="mt-2 space-y-1.5 text-[13.5px] text-[#15302b]/65 leading-relaxed">
              <li>إحضار طلب الطبيب أو بطاقة التأمين إن وُجدت.</li>
              <li>شرب ماء كافٍ قبل سحب الدم لتسهيل العملية.</li>
              <li>إبلاغ الفني بأي أدوية تتناولها بانتظام.</li>
            </ul>
          </div>
        </div>

        <div className="mt-6 flex justify-center">
          <Link to="/book?cat=lab"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary text-[rgb(var(--color-bg))] text-sm font-display font-semibold">
            <CalendarCheck size={18} /> احجز تحليل الآن
          </Link>
        </div>
      </section>
    </div>
  )
}
