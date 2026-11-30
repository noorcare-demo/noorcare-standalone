import { useEffect, useMemo, useState } from 'react'
import { Play, Eye } from 'lucide-react'
import { db } from '../../lib/api'
import { computeCommissions } from '../../lib/commissions'
import { getSettings } from '../../lib/settings'
import ListToolbar, { applyFilters } from '../ListToolbar'
import { Card, Btn, Empty, Spinner, Modal, TableWrap, Th, Td, money } from '../ui'
import { can } from '../../lib/session'

export default function PayrollTab() {
  const [rows, setRows] = useState(null)
  const [commDue, setCommDue] = useState(null)
  const [month, setMonth] = useState(null)
  const [q, setQ] = useState('')
  const [view, setView] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = () => db.list('payroll').then(setRows).catch(() => setRows([]))
  useEffect(() => { load() }, [])
  // عمولات الأطباء لنفس الشهر — تُحسب بقواعد الإدارة في شاشة العمولات
  useEffect(() => {
    if (!month) return
    Promise.all([db.list('commissions'), db.list('invoices'), db.list('visits')])
      .then(([rules, invoices, visits]) => {
        const { total } = computeCommissions({ invoices, visits, rules, from: `${month}-01`, to: `${month}-31` })
        setCommDue(total)
      })
      .catch(() => setCommDue(null))
  }, [month])

  const months = useMemo(() => [...new Set((rows || []).map((p) => p.month))].sort().reverse(), [rows])
  useEffect(() => { if (!month && months.length) setMonth(months[0]) }, [months, month])

  if (!rows) return <Spinner />
  const slips = applyFilters(rows.filter((p) => p.month === month), q, {}, (p) => `${p.empId || ''} ${p.name || ''}`)
  const sum = (f) => slips.reduce((s, p) => s + (p[f] || 0), 0)
  const employerCost = sum('gross') + sum('gosiEmployer')
  const nextMonth = defaultNextMonth()
  const country = (getSettings().country || 'SA')

  async function runPayroll() {
    setBusy(true); setError('')
    try {
      if (!can('pay', 'payroll')) throw new Error('لا تملك صلاحية ترحيل المرتبات')
      await db.action('payroll-run', { month: nextMonth })
      await load()
      setMonth(nextMonth)
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  return (
    <div className="space-y-4">
      {commDue != null && (
        <Card className="p-3 flex items-center justify-between">
          <span className="text-sm text-primary/60 font-bold">عمولات الأطباء المستحقة لشهر {month} (بقواعد الإدارة — تُصرف مع مرتبات الشهر)</span>
          <span className="font-display font-bold text-secondary">{money(commDue)}</span>
        </Card>
      )}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">المرتبات <span className="text-xs text-primary/50">({country === 'SA' ? 'قواعد السعودية — GOSI' : 'قواعد مصر — التأمينات'})</span></h2>
        <div className="flex gap-2 items-center">
          <select value={month || ''} onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-primary/15 bg-white px-3 py-2 text-sm" dir="ltr">
            {months.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          {can('add','payroll') && (<Btn onClick={runPayroll} disabled={busy || months.includes(nextMonth)}>
            <Play size={14} /> مسير مرتبات {nextMonth}
          </Btn>)}
        </div>
      </div>
      {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

      <ListToolbar
        page="payroll"
        q={q} setQ={setQ} placeholder="ابحث باسم الموظف أو الكود"
        exportName={`payroll-${month || ''}`} exportTitle={`مسير مرتبات ${month || ''}`}
        exportHeaders={['القسيمة', 'الكود', 'الاسم', 'الأساسي', 'البدلات', 'الإجمالي', 'التأمينات (الموظف)', 'الخصومات', 'الصافي', 'حصة المنشأة']}
        exportRows={slips.map((p) => [p.payslipId, p.empId, p.name, p.basic, p.allowance, p.gross, p.gosiEmp, p.deduction, p.net, p.gosiEmployer])}
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">إجمالي المستحق (Gross)</div><div className="font-display font-bold text-primary text-lg">{money(sum('gross'))}</div></Card>
        <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">تأمينات الموظفين</div><div className="font-display font-bold text-red-600 text-lg">{money(sum('gosiEmp'))}</div></Card>
        <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">استقطاعات الحضور</div><div className="font-display font-bold text-red-600 text-lg">{money(sum('attDeductions'))}</div></Card>
        <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">صافي المدفوع</div><div className="font-display font-bold text-emerald-700 text-lg">{money(sum('net'))}</div></Card>
        <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">تكلفة المنشأة الكاملة</div><div className="font-display font-bold text-secondary text-lg">{money(employerCost)}</div></Card>
      </div>

      <Card>
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>القسيمة</Th><Th>الموظف</Th><Th>الأساسي</Th><Th>البدلات</Th><Th>الإجمالي</Th><Th>التأمينات</Th><Th>استقطاعات</Th><Th>الصافي</Th><Th></Th>
          </tr></thead>
          <tbody>
            {slips.map((p) => (
              <tr key={p.payslipId} className="border-b border-primary/5 hover:bg-primary/2">
                <Td className="font-mono text-xs">{p.payslipId}</Td>
                <Td className="font-bold">{p.name} <span className="font-mono text-[10px] text-primary/40">{p.empId}</span></Td>
                <Td>{money(p.basic)}</Td>
                <Td className="text-emerald-700">{money(p.allowance)}</Td>
                <Td>{money(p.gross)}</Td>
                <Td className="text-red-600">{money(p.gosiEmp)}</Td>
                <Td className="text-red-600">{money(p.attDeductions)}</Td>
                <Td className="font-bold">{money(p.net)}</Td>
                <Td><Btn size="sm" variant="ghost" onClick={() => setView(p)}><Eye size={13} /> تفاصيل</Btn></Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        {slips.length === 0 && <Empty text="لا توجد قسائم لهذا الشهر" />}
      </Card>

      {view && <SlipView p={view} onClose={() => setView(null)} />}
    </div>
  )
}

function SlipView({ p, onClose }) {
  const R = ({ k, v, neg, bold }) => (
    <div className="flex justify-between text-sm">
      <span className="text-primary/60">{k}</span>
      <span className={`${neg ? 'text-red-600' : ''} ${bold ? 'font-display font-bold text-primary text-base' : 'font-semibold'}`}>{v}</span>
    </div>
  )
  return (
    <Modal title={`قسيمة راتب ${p.name} — ${p.month}`} onClose={onClose}>
      <div className="space-y-3 text-sm">
        <div className="bg-primary/4 rounded-xl p-3 font-mono text-xs" dir="ltr">{p.payslipId} · {p.empId} · {p.runId}</div>
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-primary/50">المستحقات</div>
          <R k="الراتب الأساسي" v={money(p.basic)} />
          <R k="بدل سكن (25%)" v={money(p.housing || 0)} />
          <R k="بدل مواصلات (10%)" v={money(p.transport || 0)} />
          {(p.otherAllowance || 0) > 0 && <R k="بدلات أخرى" v={money(p.otherAllowance)} />}
          <R k="إجمالي المستحق" v={money(p.gross)} bold />
        </div>
        <div className="space-y-1.5 border-t border-primary/10 pt-2">
          <div className="text-xs font-bold text-primary/50">الاستقطاعات</div>
          <R k={`GOSI — حصة الموظف 9.75% (أجر خاضع ${money(p.siBase || 0)})`} v={`- ${money(p.gosiEmp || 0)}`} neg />
          <R k={`خصم تأخير (${p.lateMinutes || 0} دقيقة / ${p.lateCount || 0} مرة)`} v={`- ${money(p.lateDeduction || 0)}`} neg />
          <R k={`خصم غياب (${p.absenceDays || 0} يوم)`} v={`- ${money(p.absenceDeduction || 0)}`} neg />
        </div>
        <div className="space-y-1.5 border-t border-primary/10 pt-2">
          <R k="صافي الراتب المدفوع" v={money(p.net)} bold />
          <R k="حصة المنشأة في التأمينات (11.75% — لا تخصم من الموظف)" v={money(p.gosiEmployer || 0)} />
          <R k="مخصص مكافأة نهاية الخدمة لهذا الشهر" v={money(p.eosAccrual || 0)} />
        </div>
        <p className="text-[11px] text-primary/40 leading-relaxed">
          مكافأة نهاية الخدمة وفق نظام العمل السعودي: نصف شهر عن كل سنة من أول 5 سنوات، وشهر كامل عن كل سنة بعدها، على أساس آخر أجر شامل.
        </p>
      </div>
    </Modal>
  )
}

function defaultNextMonth() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
