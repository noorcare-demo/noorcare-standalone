import { useEffect, useState } from 'react'
import { db } from '../../lib/api'
import { Card, Spinner, money } from '../ui'

export default function ReportsTab() {
  const [r, setR] = useState(null)
  useEffect(() => { db.reports().then(setR).catch(() => setR(null)) }, [])
  if (!r) return <Spinner />

  return (
    <div className="space-y-4">
      <h2 className="font-display font-bold text-xl text-primary">التقارير</h2>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="إيراد محصل" value={money(r.revenue.total)} tone="text-emerald-700" />
        <Stat label="مستحقات مفتوحة" value={money(r.revenue.outstanding)} tone="text-red-600" />
        <Stat label="الزيارات" value={r.visits.count} />
        <Stat label="المرضى" value={r.patients} />
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        <BarCard title="الزيارات لكل طبيب" data={r.visits.byDoctor} />
        <BarCard title="الزيارات لكل تخصص" data={r.visits.bySpecialty} />
        <BarCard title="طلبات التحاليل والأشعة حسب الحالة" data={r.orders.byStatus} />
        <BarCard title="الإيراد حسب نوع الدفع" data={r.revenue.byKind} moneyVals />
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        <Card className="p-4">
          <h3 className="font-display font-bold text-primary text-sm mb-3">إجمالي المرتبات الشهرية</h3>
          {Object.entries(r.payroll.byMonth).map(([m, v]) => (
            <div key={m} className="flex justify-between text-sm py-1.5 border-b border-primary/5 last:border-0">
              <span>شهر <span dir="ltr">{m}</span></span><b>{money(v)}</b>
            </div>
          ))}
        </Card>
        <Card className="p-4">
          <h3 className="font-display font-bold text-primary text-sm mb-3">مخزون منخفض (≤ 10)</h3>
          {r.pharmacy.lowStock.length === 0 ? (
            <p className="text-sm text-primary/50">كل الأصناف فوق حد الطلب</p>
          ) : r.pharmacy.lowStock.map((p) => (
            <div key={p.sku} className="flex justify-between text-sm py-1.5 border-b border-primary/5 last:border-0">
              <span>{p.name}</span><b className="text-amber-700">{p.qty}</b>
            </div>
          ))}
          <div className="text-xs text-primary/40 mt-2">إجمالي الأصناف: {r.pharmacy.items}</div>
        </Card>
      </div>
    </div>
  )
}

function Stat({ label, value, tone = 'text-primary' }) {
  return (
    <Card className="p-4 text-center">
      <div className="text-[11px] text-primary/50 font-bold mb-1">{label}</div>
      <div className={`font-display font-bold text-xl ${tone}`}>{value}</div>
    </Card>
  )
}

function BarCard({ title, data, moneyVals }) {
  const entries = Object.entries(data || {})
  const max = Math.max(1, ...entries.map(([, v]) => v))
  return (
    <Card className="p-4">
      <h3 className="font-display font-bold text-primary text-sm mb-3">{title}</h3>
      {entries.length === 0 ? <p className="text-sm text-primary/40">لا بيانات</p> : (
        <div className="space-y-2">
          {entries.map(([k, v]) => (
            <div key={k}>
              <div className="flex justify-between text-xs mb-0.5">
                <span className="font-semibold">{k}</span>
                <b className="text-primary">{moneyVals ? money(v) : v}</b>
              </div>
              <div className="h-2 rounded-full bg-primary/8 overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-l from-primary to-secondary" style={{ width: `${Math.round((v / max) * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}
