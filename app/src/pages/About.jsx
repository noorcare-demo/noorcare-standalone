import { Link } from 'react-router-dom'
import { ArrowLeft, Stethoscope } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import { ABOUT_NUMBERS, TEAM, CLINIC } from '../data/clinic'
import { useClinic } from '../lib/clinic'

export default function About() {
  const c = useClinic()
  return (
    <div>
      <PageHeader
        eyebrow="من نحن"
        title={c.name}
        subtitle="بدأنا في 2017 بعيادتين، واليوم صرنا مجمعًا يضم تسع تخصصات ومعملًا وقسم أشعة، يخدم أكثر من 12 ألف زيارة سنويًا."
      />

      <section className="max-w-7xl mx-auto px-5 md:px-8 py-10 md:py-14">
        <div className="grid lg:grid-cols-[1.3fr_1fr] gap-8">
          <div className="space-y-5 text-[15px] text-[#15302b]/70 leading-loose">
            <p>
              وُلد {c.name} من فكرة بسيطة: أن يحصل المريض على التشخيص والمتابعة في مكان واحد، دون أن يتنقّل بين
              معمل هنا وأشعة هناك. لذلك جمعنا العيادات والتحاليل والأشعة تحت سقف واحد، وربطنا ملف كل مريض
              بفريقه المعالج.
            </p>
            <p>
              نؤمن أن الطمأنينة جزء من العلاج، ولذلك حرصنا على مواعيد دقيقة، وأسعار معلنة قبل الحجز،
              وشرح واضح لكل خطوة — من لحظة الحجز حتى استلام النتيجة.
            </p>
            <p>
              فريقنا يضم 31 فردًا بين استشاريين وأخصائيين وتمريض وإدارة، يعملون ستة أيام في الأسبوع،
              مع قسم أشعة ومعمل يعملان حتى الثامنة مساءً.
            </p>
            <div className="rounded-2xl border border-primary/10 bg-white p-5">
              <p className="font-display font-bold text-primary flex items-center gap-2"><Stethoscope size={17} /> رسالتنا</p>
              <p className="mt-2 text-[14px] text-[#15302b]/65 leading-relaxed">
                رعاية طبية واضحة وسهلة، تُقدَّم باحترام ووقت كافٍ لكل مريض.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-px rounded-3xl overflow-hidden bg-primary/10 border border-primary/10 h-fit">
            {ABOUT_NUMBERS.map((n) => (
              <div key={n.label} className="bg-[rgb(var(--color-bg))] p-5">
                <p className="font-display font-bold text-2xl text-primary leading-tight">{n.value}</p>
                <p className="mt-1.5 text-[12.5px] text-[#15302b]/55">{n.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14">
          <h2 className="font-display font-bold text-2xl md:text-3xl text-primary">فريق الأطباء</h2>
          <p className="mt-2 text-[#15302b]/60 text-[15px]">نخبة من الاستشاريين والأخصائيين في كل تخصص.</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TEAM.map((d, i) => (
              <div key={d.name} className="rounded-2xl bg-white border border-primary/10 p-5 rise" style={{ animationDelay: `${i * 40}ms` }}>
                <div className="flex items-center gap-3">
                  <span className="grid place-items-center w-11 h-11 rounded-full bg-primary/8 text-primary font-display font-bold text-sm">
                    {d.name.replace('د. ', '').slice(0, 1)}
                  </span>
                  <div>
                    <p className="font-display font-bold text-[15px] text-[#15302b]">{d.name}</p>
                    <p className="text-[12px] text-primary">{d.role}</p>
                  </div>
                </div>
                <p className="mt-3 text-[12.5px] text-[#15302b]/55 leading-relaxed">{d.note}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 rounded-3xl bg-primary text-[rgb(var(--color-bg))] p-7 md:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div>
            <h3 className="font-display font-bold text-xl md:text-2xl">تحتاج استشارة؟</h3>
            <p className="mt-2 text-[14px] text-[rgb(var(--color-bg))]/70">
              احجز مع التخصص المناسب، أو اتصل بنا على <span dir="ltr">{CLINIC.phone}</span>.
            </p>
          </div>
          <Link to="/book" className="flex items-center gap-2 px-5 py-3 rounded-xl bg-secondary text-[#2a2107] text-sm font-display font-bold shrink-0">
            احجز موعد <ArrowLeft size={16} />
          </Link>
        </div>
      </section>
    </div>
  )
}
