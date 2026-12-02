import { useState } from 'react'
import { db } from '../../lib/api'
import { Card, Empty, Spinner, useAsync, money, Modal, Btn, TableWrap, Th, Td } from '../ui'
import { Gauge, TrendingUp, Users, Stethoscope, Receipt, Wallet, Percent, CalendarCheck, Download, Printer, ChevronLeft } from 'lucide-react'
import { clinic } from '../../lib/clinic'
import { exportCsv, exportPdf } from '../../lib/export'
import { can } from '../../lib/session'

function Kpi({ icon: Icon, label, value, sub, tone = 'text-primary', onClick }) {
  return (
    <Card className={`p-4 ${onClick ? 'cursor-pointer hover:border-primary/30 hover:shadow-sm transition' : ''}`} onClick={onClick}>
      <div className="flex items-center gap-2 text-xs font-bold text-primary/50 mb-2"><Icon size={15} className="text-secondary" /> {label}{onClick && <ChevronLeft size={13} className="ms-auto text-primary/25" />}</div>
      <div className={`text-2xl font-display font-black ${tone}`}>{value}</div>
      {sub && <div className="text-[11px] text-primary/40 mt-1 font-semibold">{sub}</div>}
    </Card>
  )
}

export default function KpisTab() {
  const [detail, setDetail] = useState(null)
  const { loading, data, error } = useAsync(
    () => Promise.all([db.reports(), db.list('invoices'), db.list('expenses'), db.list('payroll'), db.list('visits'), db.list('patients')]),
    [],
  )
  if (loading) return <Spinner />
  if (error) return <Empty text={error.message} />
  const [rep, invoices, expenses, payroll, visits, patients] = data

  const paid = invoices.filter((i) => i.status === 'مدفوعة')
  const unpaid = invoices.filter((i) => i.status !== 'مدفوعة')
  const revenue = paid.reduce((s, i) => s + (Number(i.total) || 0), 0) + unpaid.reduce((s, i) => s + (Number(i.paidAmount) || 0), 0)
  const outstanding = unpaid.reduce((s, i) => s + (Number(i.total) || 0) - (Number(i.paidAmount) || 0), 0)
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

  // تفاصيل كل مؤشر: صفوف جاهزة للعرض والتصدير
  const details = {
    collected: { title: 'الإيرادات المحصلة', headers: ['الفاتورة', 'التاريخ', 'المريض', 'النوع', 'الإجمالي', 'طريقة السداد'], rows: paid.map((i) => [i.id, i.date, i.patientName, i.kind, i.total, i.payMethod === 'بنكي' ? 'بطاقة' : 'نقدي']) },
    outstanding: { title: 'مستحق غير محصل', headers: ['الفاتورة', 'التاريخ', 'المريض', 'النوع', 'الإجمالي', 'الحالة'], rows: unpaid.map((i) => [i.id, i.date, i.patientName, i.kind, i.total, i.status]) },
    visits: { title: 'الزيارات', headers: ['الزيارة', 'التاريخ', 'المريض', 'الطبيب', 'التخصص', 'المرحلة', 'المبلغ'], rows: visits.map((v) => [v.visitId, v.date, v.patientName, v.doctor, v.specialty, v.stage, v.amount]) },
    rate: { title: 'معدل التحصيل', headers: ['البند', 'القيمة'], rows: [['إجمالي المفوتر', revenue + outstanding], ['المحصل', revenue], ['غير المحصل', outstanding], ['معدل التحصيل', `${collectionRate}%`]] },
    payroll: { title: 'تكلفة الرواتب', headers: ['القسيمة', 'الشهر', 'الموظف', 'الإجمالي', 'الخصومات', 'الصافي', 'حصة المنشأة'], rows: payroll.map((p) => [p.payslipId, p.month, p.name, p.gross, p.deduction, p.net, p.gosiEmployer]) },
    expenses: { title: 'المصروفات', headers: ['النوع', 'البيان', 'التاريخ', 'المبلغ'], rows: [...payroll.map((p) => ['رواتب', p.name, p.month, p.gross]), ...expenses.map((e) => [e.category || 'تشغيل', e.title, e.date, e.amount])] },
    net: { title: 'صافي الربح (قائمة الدخل)', headers: ['البند', 'القيمة'], rows: [['إيرادات مستحقة', ledger.revenue], ['مصروفات (رواتب + تشغيل)', ledger.expenses], ['صافي الربح', net]] },
    patients: { title: 'المرضى المسجلون', headers: ['رقم الملف', 'الاسم', 'الهاتف', 'النوع', 'السن', 'التأمين'], rows: patients.map((p) => [p.mrn, p.name, p.phone, p.gender, p.age, p.insurer || 'نقدي']) },
  }
  const open = (key) => setDetail({ key, ...details[key] })

  return (
    <div className="space-y-5">
      <h2 className="font-display font-bold text-primary text-lg flex items-center gap-2"><Gauge size={20} /> لوحة المؤشرات</h2>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi icon={TrendingUp} label="الإيرادات المحصلة" value={money(revenue)} sub={`${paid.length} فاتورة مدفوعة — اضغط للتفاصيل`} tone="text-emerald-700" onClick={() => open('collected')} />
        <Kpi icon={Receipt} label="مستحق غير محصل" value={money(outstanding)} sub={`${unpaid.length} فاتورة`} tone={outstanding ? 'text-red-600' : 'text-primary'} onClick={() => open('outstanding')} />
        <Kpi icon={Stethoscope} label="عدد الزيارات" value={rep.visits.count} sub={`متوسط الفاتورة ${money(avgInvoice)}`} onClick={() => open('visits')} />
        <Kpi icon={Percent} label="معدل التحصيل" value={`${collectionRate}%`} sub="محصل / إجمالي المفوتر" onClick={() => open('rate')} />
        <Kpi icon={Wallet} label="تكلفة الرواتب" value={money(payrollCost)} sub={`${payroll.length} قسيمة`} onClick={() => open('payroll')} />
        <Kpi icon={Wallet} label="إجمالي المصروفات" value={money(ledger.expenses)} sub="رواتب + تشغيل (دفتر اليومية)" onClick={() => open('expenses')} />
        <Kpi icon={TrendingUp} label="صافي الربح" value={money(net)} sub="قائمة الدخل — أساس الاستحقاق" tone={net >= 0 ? 'text-emerald-700' : 'text-red-600'} onClick={() => open('net')} />
        <Kpi icon={Users} label="المرضى المسجلون" value={rep.patients} sub={`${confirmed} حجز مؤكد قادم`} onClick={() => open('patients')} />
      </div>

      <p className="text-[11px] text-primary/55 leading-relaxed bg-primary/4 rounded-xl px-3 py-2">
        صافي الربح محسوب من دفتر اليومية على أساس الاستحقاق: إيرادات مستحقة {money(ledger.revenue)} − مصروفات {money(ledger.expenses)} = <b>{money(net)}</b>، وهو نفس رقم تقرير «قائمة الدخل» في المحاسبة. أما «الإيرادات المحصلة» فهي النقد المستلم فعلياً. اضغط أي مؤشر لعرض تفاصيله وتصديره.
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

      {detail && (
        <Modal title={detail.title} onClose={() => setDetail(null)} wide>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs text-primary/50 font-semibold">{detail.rows.length} سطر</span>
            <div className="flex gap-1.5">
              {can('export','reports') && (<Btn size="sm" variant="ghost" onClick={() => exportCsv(`${detail.key}-${new Date().toISOString().slice(0, 10)}`, detail.headers, detail.rows)}><Download size={13} /> Excel</Btn>)}
              {can('print','reports') && (<Btn size="sm" variant="ghost" onClick={() => exportPdf(detail.title, detail.headers, detail.rows, clinic(), new Date().toISOString().slice(0, 10))}><Printer size={13} /> PDF</Btn>)}
            </div>
          </div>
          <div className="max-h-[60vh] overflow-auto">
            <TableWrap>
              <thead><tr className="border-b border-primary/10 bg-primary/3">{detail.headers.map((h) => <Th key={h}>{h}</Th>)}</tr></thead>
              <tbody>
                {detail.rows.length === 0 ? <tr><td colSpan={detail.headers.length} className="p-4 text-center text-xs text-primary/40">لا توجد بيانات</td></tr>
                  : detail.rows.slice(0, 500).map((r, i) => <tr key={i} className="border-b border-primary/5">{r.map((c, j) => <Td key={j}>{typeof c === 'number' ? c.toLocaleString('en-US') : c}</Td>)}</tr>)}
              </tbody>
            </TableWrap>
          </div>
        </Modal>
      )}
    </div>
  )
}
