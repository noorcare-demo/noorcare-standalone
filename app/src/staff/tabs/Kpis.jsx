import { db } from '../../lib/api'
import { Card, Empty, Spinner, useAsync, money } from '../ui'
import { Gauge, TrendingUp, Users, Stethoscope, Receipt, Wallet, Percent, CalendarCheck } from 'lucide-react'

function Kpi({ icon: Icon, label, value, sub, tone = 'text-primary' }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 text-xs font-bold text-primary/50 mb-2"><Icon size={15} className="text-secondary" /> {label}</div>
      <div className={`text-2xl font-display font-black ${tone}`}>{value}</div>
      {sub && <div className="text-[11px] text-primary/40 mt-1 font-semibold">{sub}</div>}
    </Card>
  )
}

export default function KpisTab() {
  const { loading, data, error } = useAsync(
    () => Promise.all([db.reports(), db.list('invoices'), db.list('expenses'), db.list('payroll')]),
    [],
  )
  if (loading) return <Spinner />
  if (error) return <Empty text={error.message} />
  const [rep, invoices, expenses, payroll] = data

  const paid = invoices.filter((i) => i.status === 'مدفوعة')
  const revenue = paid.reduce((s, i) => s + (Number(i.total) || 0), 0)
  const outstanding = invoices.filter((i) => i.status !== 'مدفوعة').reduce((s, i) => s + (Number(i.total) || 0), 0)
  const avgInvoice = paid.length ? Math.round(revenue / paid.length) : 0
  const collectionRate = revenue + outstanding ? Math.round((revenue / (revenue + outstanding)) * 100) : 0
  const payrollCost = payroll.reduce((s, p) => s + (Number(p.gross) || 0) - (Number(p.attDeductions) || 0) + (Number(p.gosiEmployer) || 0), 0)
  const expenseTotal = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0)
  // صافي الربح من دفتر اليومية (أساس الاستحقاق) — نفس رقم تقرير قائمة الدخل
  const ledger = rep.accounting || { revenue: revenue, expenses: payrollCost + expenseTotal, net: revenue - payrollCost - expenseTotal }
  const net = ledger.net
  const confirmed = rep.bookings.byStatus['مؤكد'] || 0

  const byDoctor = Object.entries(rep.visits.byDoctor).sort((a, b) => b[1] - a[1]).slice(0, 6)
  const maxDoc = byDoctor.length ? byDoctor[0][1] : 1
  const byKind = Object.entries(rep.revenue.byKind).sort((a, b) => b[1] - a[1])
  const maxKind = byKind.length ? byKind[0][1] : 1

  return (
    <div className="space-y-5">
      <h2 className="font-display font-bold text-primary text-lg flex items-center gap-2"><Gauge size={20} /> لوحة المؤشرات</h2>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi icon={TrendingUp} label="الإيرادات المحصلة" value={money(revenue)} sub={`${paid.length} فاتورة مدفوعة`} tone="text-emerald-700" />
        <Kpi icon={Receipt} label="مستحق غير محصل" value={money(outstanding)} sub={`${invoices.length - paid.length} فاتورة`} tone={outstanding ? 'text-red-600' : 'text-primary'} />
        <Kpi icon={Stethoscope} label="عدد الزيارات" value={rep.visits.count} sub={`متوسط الفاتورة ${money(avgInvoice)}`} />
        <Kpi icon={Percent} label="معدل التحصيل" value={`${collectionRate}%`} sub="محصل / إجمالي المفوتر" />
        <Kpi icon={Wallet} label="تكلفة الرواتب" value={money(payrollCost)} sub={`${payroll.length} قسيمة`} />
        <Kpi icon={Wallet} label="إجمالي المصروفات" value={money(ledger.expenses)} sub="رواتب + تشغيل (دفتر اليومية)" />
        <Kpi icon={TrendingUp} label="صافي الربح" value={money(net)} sub="قائمة الدخل — أساس الاستحقاق" tone={net >= 0 ? 'text-emerald-700' : 'text-red-600'} />
        <Kpi icon={Users} label="المرضى المسجلون" value={rep.patients} sub={`${confirmed} حجز مؤكد قادم`} />
      </div>

      <p className="text-[11px] text-primary/55 leading-relaxed bg-primary/4 rounded-xl px-3 py-2">
        صافي الربح محسوب من دفتر اليومية على أساس الاستحقاق: إيرادات مستحقة {money(ledger.revenue)} − مصروفات {money(ledger.expenses)} = <b>{money(net)}</b>، وهو نفس رقم تقرير «قائمة الدخل» في المحاسبة. أما «الإيرادات المحصلة» فهي النقد المستلم فعلياً.
      </p>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="p-4">
          <h3 className="font-display font-bold text-primary mb-3">الزيارات حسب الطبيب</h3>
          <div className="space-y-2.5">
            {byDoctor.map(([doc, n]) => (
              <div key={doc}>
                <div className="flex justify-between text-xs font-bold text-primary/70 mb-1"><span>{doc}</span><span>{n}</span></div>
                <div className="h-2 rounded-full bg-primary/8 overflow-hidden">
                  <div className="h-full rounded-full bg-primary/70" style={{ width: `${(n / maxDoc) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-4">
          <h3 className="font-display font-bold text-primary mb-3">الإيراد حسب نوع الدفع</h3>
          <div className="space-y-2.5">
            {byKind.map(([k, v]) => (
              <div key={k}>
                <div className="flex justify-between text-xs font-bold text-primary/70 mb-1"><span>{k}</span><span>{money(v)}</span></div>
                <div className="h-2 rounded-full bg-primary/8 overflow-hidden">
                  <div className="h-full rounded-full bg-secondary/80" style={{ width: `${(v / maxKind) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-3 border-t border-primary/8 flex items-center gap-2 text-xs text-primary/50 font-semibold">
            <CalendarCheck size={14} /> الحجوزات: {Object.entries(rep.bookings.byStatus).map(([k, v]) => `${k} ${v}`).join(' · ') || 'لا توجد'}
          </div>
        </Card>
      </div>
    </div>
  )
}
