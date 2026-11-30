import { useEffect, useMemo, useState } from 'react'
import { Save, Percent } from 'lucide-react'
import { db } from '../../lib/api'
import { vatPct } from '../../lib/settings'
import { Card, Btn, Empty, Spinner, TableWrap, Th, Td, money } from '../ui'

// عمولات الأطباء على الطريقة السعودية: نسبة من صافي المحصل (بعد استبعاد الضريبة)
// وتختلف النسبة بين الكشف النقدي وكشف التأمين والإجراءات
export default function CommissionsTab() {
  const [rules, setRules] = useState(null)
  const [invoices, setInvoices] = useState([])
  const [visits, setVisits] = useState([])
  const [month, setMonth] = useState('')
  const [saved, setSaved] = useState('')

  const load = () => {
    Promise.all([db.list('commissions'), db.list('invoices'), db.list('visits')])
      .then(([c, inv, vs]) => { setRules(c); setInvoices(inv); setVisits(vs) })
      .catch(() => setRules([]))
  }
  useEffect(() => { load() }, [])

  const months = useMemo(() => [...new Set(invoices.map((i) => i.date.slice(0, 7)))].sort().reverse(), [invoices])
  useEffect(() => { if (!month && months.length) setMonth(months[0]) }, [months, month])

  const rows = useMemo(() => {
    if (!rules || !month) return []
    const vatDiv = 1 + vatPct() / 100
    const visitDoctor = Object.fromEntries(visits.map((v) => [v.visitId, v.doctor]))
    const per = {}
    for (const inv of invoices) {
      if (inv.status !== 'مدفوعة' || !inv.date.startsWith(month)) continue
      const doctor = inv.visitId ? visitDoctor[inv.visitId] : null
      if (!doctor) continue
      const d = per[doctor] || (per[doctor] = { doctor, cashNet: 0, insNet: 0, procNet: 0, gross: 0, count: 0 })
      d.gross += inv.total
      d.count += 1
      for (const l of inv.lines || []) {
        const net = (l.qty * l.price) / vatDiv
        if (String(l.label).startsWith('كشف')) {
          if (inv.kind === 'تأمين') d.insNet += net; else d.cashNet += net
        } else d.procNet += net
      }
    }
    return rules.map((r) => {
      const d = per[r.doctor] || { cashNet: 0, insNet: 0, procNet: 0, gross: 0, count: 0 }
      const due = Math.round(d.cashNet * r.cashPct / 100 + d.insNet * r.insPct / 100 + d.procNet * r.procPct / 100)
      return { rule: r, ...d, due }
    })
  }, [rules, invoices, visits, month])

  if (!rules) return <Spinner />
  const totalDue = rows.reduce((s, r) => s + r.due, 0)

  async function saveRule(rule, patch) {
    const next = { ...rule, ...patch }
    setRules(rules.map((r) => (r.doctor === rule.doctor ? next : r)))
    await db.update('commissions', rule.doctor, { cashPct: next.cashPct, insPct: next.insPct, procPct: next.procPct })
    setSaved(rule.doctor)
    setTimeout(() => setSaved(''), 1500)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">عمولات الأطباء</h2>
        <select value={month} onChange={(e) => setMonth(e.target.value)} className="rounded-xl border border-primary/15 bg-white px-3 py-2 text-sm" dir="ltr">
          {months.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </div>
      <div className="bg-primary/4 border border-primary/10 rounded-2xl px-4 py-3 text-xs text-primary/70 leading-relaxed">
        أساس الحساب (النظام السعودي): <b>على المحصل فقط</b> من فواتير الشهر المدفوعة، بعد استبعاد ضريبة القيمة المضافة ({vatPct()}%).
        نسبة الكشف النقدي تختلف عن كشف التأمين، وبنود الإجراءات (تحاليل/أشعة/أدوية داخل الفاتورة) تحسب بنسبة الإجراءات.
      </div>

      <Card className="p-4 flex items-center justify-between">
        <span className="text-sm text-primary/60 font-bold">إجمالي عمولات {month} المستحقة للأطباء</span>
        <span className="font-display font-bold text-secondary text-xl">{money(totalDue)}</span>
      </Card>

      <Card>
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>الطبيب</Th><Th>فواتير</Th><Th>المحصل (شامل الضريبة)</Th>
            <Th>نقدي صافٍ × نسبة الكشف</Th><Th>تأمين صافٍ × النسبة</Th><Th>إجراءات صافية × النسبة</Th><Th>العمولة المستحقة</Th>
          </tr></thead>
          <tbody>
            {rows.map(({ rule: r, cashNet, insNet, procNet, gross, count, due }) => (
              <tr key={r.doctor} className="border-b border-primary/5 hover:bg-primary/2">
                <Td className="font-bold">{r.doctor} {saved === r.doctor && <span className="text-emerald-600 text-[10px] font-normal">✓ حُفظ</span>}</Td>
                <Td>{count}</Td>
                <Td>{money(Math.round(gross))}</Td>
                <Td className="text-xs">
                  {money(Math.round(cashNet))} ×
                  <PctInput value={r.cashPct} onSave={(v) => saveRule(r, { cashPct: v })} />
                  = <b>{money(Math.round(cashNet * r.cashPct / 100))}</b>
                </Td>
                <Td className="text-xs">
                  {money(Math.round(insNet))} ×
                  <PctInput value={r.insPct} onSave={(v) => saveRule(r, { insPct: v })} />
                  = <b>{money(Math.round(insNet * r.insPct / 100))}</b>
                </Td>
                <Td className="text-xs">
                  {money(Math.round(procNet))} ×
                  <PctInput value={r.procPct} onSave={(v) => saveRule(r, { procPct: v })} />
                  = <b>{money(Math.round(procNet * r.procPct / 100))}</b>
                </Td>
                <Td className="font-bold text-secondary">{money(due)}</Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        {rows.length === 0 && <Empty text="لا توجد قواعد عمولة بعد" />}
      </Card>
      <div className="text-[11px] text-primary/40 flex items-center gap-1.5"><Percent size={13} /> انقر على أي نسبة لتعديلها — التعديل يُحفظ فوراً ويعيد حساب العمولة.</div>
    </div>
  )
}

function PctInput({ value, onSave }) {
  const [v, setV] = useState(value)
  useEffect(() => setV(value), [value])
  return (
    <span className="inline-flex items-center gap-0.5 mx-1" dir="ltr">
      <input
        type="number" min="0" max="100" value={v}
        onChange={(e) => setV(e.target.value)}
        onBlur={() => Number(v) !== value && onSave(Math.max(0, Math.min(100, Number(v) || 0)))}
        className="w-14 rounded-lg border border-primary/20 px-1.5 py-0.5 text-center text-xs font-bold text-primary"
      />
      <span className="text-[10px] text-primary/50">%</span>
      {Number(v) !== value && (
        <button onClick={() => onSave(Math.max(0, Math.min(100, Number(v) || 0)))} className="text-emerald-600 hover:bg-emerald-50 rounded p-0.5"><Save size={12} /></button>
      )}
    </span>
  )
}
