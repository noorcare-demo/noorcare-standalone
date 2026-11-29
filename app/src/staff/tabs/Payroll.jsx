import { useEffect, useMemo, useState } from 'react'
import { Play } from 'lucide-react'
import { db } from '../../lib/api'
import { Card, Btn, Empty, Spinner, TableWrap, Th, Td, money } from '../ui'

export default function PayrollTab() {
  const [rows, setRows] = useState(null)
  const [month, setMonth] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = () => db.list('payroll').then(setRows).catch(() => setRows([]))
  useEffect(() => { load() }, [])

  const months = useMemo(() => [...new Set((rows || []).map((p) => p.month))].sort().reverse(), [rows])
  useEffect(() => { if (!month && months.length) setMonth(months[0]) }, [months, month])

  if (!rows) return <Spinner />
  const slips = rows.filter((p) => p.month === month)
  const total = slips.reduce((s, p) => s + (p.net || 0), 0)
  const nextMonth = defaultNextMonth()

  async function runPayroll() {
    setBusy(true); setError('')
    try {
      await db.action('payroll-run', { month: nextMonth })
      await load()
      setMonth(nextMonth)
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">المرتبات</h2>
        <div className="flex gap-2 items-center">
          <select value={month || ''} onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-primary/15 bg-white px-3 py-2 text-sm">
            {months.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <Btn onClick={runPayroll} disabled={busy || months.includes(nextMonth)}>
            <Play size={14} /> توليد مرتبات {nextMonth}
          </Btn>
        </div>
      </div>
      {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

      <Card className="p-4 flex items-center justify-between">
        <span className="text-sm text-primary/60 font-bold">إجمالي صافي مرتبات {month} ({slips.length} قسيمة)</span>
        <span className="font-display font-bold text-primary text-xl">{money(total)}</span>
      </Card>

      <Card>
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>القسيمة</Th><Th>الكود</Th><Th>الموظف</Th><Th>الأساسي</Th><Th>البدلات</Th><Th>الخصومات</Th><Th>الصافي</Th>
          </tr></thead>
          <tbody>
            {slips.map((p) => (
              <tr key={p.payslipId} className="border-b border-primary/5 hover:bg-primary/2">
                <Td className="font-mono text-xs">{p.payslipId}</Td>
                <Td className="font-mono text-xs">{p.empId}</Td>
                <Td className="font-bold">{p.name}</Td>
                <Td>{money(p.basic)}</Td>
                <Td className="text-emerald-700">{money(p.allowance)}</Td>
                <Td className="text-red-600">{money(p.deduction)}</Td>
                <Td className="font-bold">{money(p.net)}</Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        {slips.length === 0 && <Empty text="لا توجد قسائم لهذا الشهر" />}
      </Card>
    </div>
  )
}

function defaultNextMonth() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
