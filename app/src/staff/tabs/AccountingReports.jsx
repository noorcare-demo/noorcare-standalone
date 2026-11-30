import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Scale, BookOpen, Landmark, TrendingUp, Wallet2, ReceiptText, Clock3,
  Percent, Stethoscope, Printer, Download, FileText, Banknote,
} from 'lucide-react'
import { db } from '../../lib/api'
import { vatPct } from '../../lib/settings'
import { clinic } from '../../lib/clinic'
import { exportCsv as exportCsvFile, exportPdf } from '../../lib/export'
import { computeCommissions, BASES } from '../../lib/commissions'
import { Card, Btn, Empty, Spinner, TableWrap, Th, Td, money, Input, Select, Field } from '../ui'
import { can } from '../../lib/session'

// التقارير المالية القياسية — كل الأرقام من دفتر اليومية نفسه (نفس مصدر شاشة المحاسبة)
const REPORTS = [
  { id: 'trial', label: 'ميزان المراجعة', icon: Scale },
  { id: 'gl', label: 'دفتر الأستاذ', icon: BookOpen },
  { id: 'bs', label: 'الميزانية العمومية', icon: Landmark },
  { id: 'pl', label: 'قائمة الدخل', icon: TrendingUp },
  { id: 'cash', label: 'التدفق النقدي', icon: Banknote },
  { id: 'aged', label: 'أعمار الذمم', icon: Clock3 },
  { id: 'daybook', label: 'دفتر اليومية', icon: FileText },
  { id: 'vat', label: 'ضريبة القيمة المضافة', icon: Percent },
  { id: 'expcat', label: 'المصروفات حسب الفئة', icon: Wallet2 },
  { id: 'comm', label: 'عمولات الأطباء', icon: ReceiptText },
  { id: 'rev', label: 'الإيرادات حسب الطبيب/العيادة/الخدمة', icon: Stethoscope },
]

const REF_LABEL = { invoice: 'فاتورة', payment: 'تحصيل', payroll: 'مرتبات', expense: 'مصروف', dispense: 'صيدلية', opening: 'قيد افتتاحي', 'po-bill': 'فاتورة مورد', 'bill-pay': 'سداد مورد', remittance: 'تحويل تأمين' }
const today = () => new Date().toISOString().slice(0, 10)

function deptOf(label) {
  const s = String(label || '')
  if (s.includes('تحليل') || s.includes('معمل')) return 'معمل'
  if (s.includes('أشعة')) return 'أشعة'
  if (s.includes('صيدلية') || s.includes('دواء')) return 'صيدلية'
  if (s.includes('كشف')) return 'كشف عيادات'
  return 'أخرى'
}

export default function AccountingReports() {
  const [journal, setJournal] = useState(null)
  const [accounts, setAccounts] = useState([])
  const [invoices, setInvoices] = useState([])
  const [visits, setVisits] = useState([])
  const [expenses, setExpenses] = useState([])
  const [rules, setRules] = useState([])
  const [claims, setClaims] = useState([])
  const [rep, setRep] = useState('trial')
  const [doctor, setDoctor] = useState('الكل')
  const [glAccount, setGlAccount] = useState('1110')
  const [from, setFrom] = useState('2026-11-01')
  const [to, setTo] = useState(today())

  useEffect(() => {
    Promise.all([
      db.list('journal'), db.list('accounts'), db.list('invoices'),
      db.list('visits'), db.list('expenses'), db.list('commissions'), db.list('claims'),
    ]).then(([j, a, inv, vs, ex, c, cl]) => {
      setJournal(j); setAccounts(a); setInvoices(inv); setVisits(vs); setExpenses(ex); setRules(c); setClaims(cl)
    }).catch(() => setJournal([]))
  }, [])

  const inPeriod = useMemo(() => (journal || []).filter((j) => j.date >= from && j.date <= to), [journal, from, to])
  const beforeFrom = useMemo(() => (journal || []).filter((j) => j.date < from), [journal, from])
  const upToTo = useMemo(() => (journal || []).filter((j) => j.date <= to), [journal, to])

  const balances = (entries) => {
    const m = {}
    for (const j of entries) for (const l of j.lines || []) {
      const x = m[l.account] || (m[l.account] = { debit: 0, credit: 0 })
      x.debit += Number(l.debit) || 0
      x.credit += Number(l.credit) || 0
    }
    return m
  }
  const balIn = useMemo(() => balances(inPeriod), [inPeriod])
  const balBefore = useMemo(() => balances(beforeFrom), [beforeFrom])
  const balAsOf = useMemo(() => balances(upToTo), [upToTo])

  const accName = (code) => (accounts.find((a) => a.code === code) || {}).name || code
  const accType = (code) => (accounts.find((a) => a.code === code) || {}).type || ''

  const balanceOf = (m, code) => {
    const b = m[code] || { debit: 0, credit: 0 }
    return ['إيرادات', 'التزامات', 'حقوق ملكية'].includes(accType(code)) ? b.credit - b.debit : b.debit - b.credit
  }
  const periodRevenue = accounts.filter((a) => a.type === 'إيرادات').reduce((s, a) => s + balanceOf(balIn, a.code), 0)
  const periodExpense = accounts.filter((a) => a.type === 'مصروفات').reduce((s, a) => s + balanceOf(balIn, a.code), 0)
  const periodNet = periodRevenue - periodExpense

  const printRef = useRef(null)
  function doPrint() { window.print() }
  function exportCsv() {
    const root = document.getElementById('print-area')
    if (!root) return
    const tables = [...root.querySelectorAll('table')]
    const lines = [[`تقرير: ${REPORTS.find((r) => r.id === rep)?.label || ''}`, `من ${from} إلى ${to}`], []]
    for (const t of tables) {
      for (const tr of t.querySelectorAll('tr')) {
        const cells = [...tr.querySelectorAll('th,td')].map((c) => `"${(c.textContent || '').trim().replace(/"/g, '""')}"`)
        if (cells.length) lines.push(cells)
      }
      lines.push([])
    }
    const csv = '\uFEFF' + lines.map((l) => l.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `report-${rep}-${from}-${to}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  if (!journal) return <Spinner />
  const label = REPORTS.find((r) => r.id === rep)?.label || ''

  return (
    <div className="space-y-3">
      <Card className="p-3 no-print">
        <div className="flex flex-wrap items-end gap-3">
          {rep === 'rev' && (
            <Field label="الطبيب">
              <Select value={doctor} onChange={(e) => setDoctor(e.target.value)}>
                <option>الكل</option>
                {[...new Set(visits.map((v) => v.doctor).filter(Boolean))].map((d) => <option key={d}>{d}</option>)}
              </Select>
            </Field>
          )}
          <Field label="من تاريخ"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} dir="ltr" /></Field>
          <Field label="إلى تاريخ"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} dir="ltr" /></Field>
          <div className="flex-1" />
          {can('print','reports') && (<Btn variant="ghost" onClick={doPrint}><Printer size={15} /> طباعة / PDF</Btn>)}
          {can('export','reports') && (<Btn variant="ghost" onClick={exportCsv}><Download size={15} /> تصدير Excel (CSV)</Btn>)}
        </div>
        <div className="flex flex-wrap gap-1.5 mt-3">
          {REPORTS.map((r) => {
            const Icon = r.icon
            return (
              <button key={r.id} onClick={() => setRep(r.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${rep === r.id ? 'bg-primary text-white' : 'bg-primary/6 text-primary/70 hover:bg-primary/12'}`}>
                <Icon size={13} /> {r.label}
              </button>
            )
          })}
        </div>
      </Card>

      <div id="print-area">
        <div className="hidden print:block mb-3">
          <div className="font-display font-bold text-lg">{clinic().name} — {label}</div>
          <div className="text-xs">الفترة: من {from} إلى {to} — بيانات تجريبية (محاكاة)</div>
        </div>

        {rep === 'trial' && <TrialBalance accounts={accounts} bal={balIn} money={money} accName={accName} />}
        {rep === 'gl' && <GeneralLedger entries={inPeriod} accounts={accounts} acc={glAccount} setAcc={setGlAccount} opening={balBefore} money={money} accName={accName} />}
        {rep === 'bs' && <BalanceSheet accounts={accounts} bal={balAsOf} balanceOf={balanceOf} periodNet={periodNet} to={to} money={money} />}
        {rep === 'pl' && <IncomeStatement accounts={accounts} bal={balIn} balanceOf={balanceOf} revenue={periodRevenue} expense={periodExpense} net={periodNet} money={money} />}
        {rep === 'cash' && <CashFlow entries={inPeriod} opening={balanceOf(balBefore, '1110') + balanceOf(balBefore, '1120')} money={money} />}
        {rep === 'aged' && <AgedReceivables invoices={invoices} claims={claims} to={to} money={money} ledgerAr={balanceOf(balAsOf, '1130')} />}
        {rep === 'daybook' && <Daybook entries={inPeriod} money={money} />}
        {rep === 'vat' && <VatReport entries={inPeriod} invoices={invoices} from={from} to={to} money={money} />}
        {rep === 'expcat' && <ExpenseByCategory expenses={expenses} from={from} to={to} money={money} />}
        {rep === 'comm' && <DoctorCommissions invoices={invoices} visits={visits} rules={rules} from={from} to={to} money={money} />}
        {rep === 'rev' && <RevenueBreakdown invoices={invoices} visits={visits} from={from} to={to} money={money} doctor={doctor} />}
      </div>
    </div>
  )
}

function Section({ title, children, note }) {
  return (
    <Card className="p-4 mb-3">
      <h3 className="font-display font-bold text-primary mb-3">{title}</h3>
      {children}
      {note && <p className="text-[11px] text-primary/45 mt-2">{note}</p>}
    </Card>
  )
}

function TrialBalance({ accounts, bal, money }) {
  const rows = accounts.map((a) => {
    const b = bal[a.code] || { debit: 0, credit: 0 }
    return { ...a, debit: b.debit, credit: b.credit, net: b.debit - b.credit }
  })
  const td = rows.reduce((s, r) => s + Math.max(0, r.net), 0)
  const tc = rows.reduce((s, r) => s + Math.max(0, -r.net), 0)
  return (
    <Section title="ميزان المراجعة">
      <TableWrap>
        <thead><tr className="border-b border-primary/10 bg-primary/3"><Th>الكود</Th><Th>الحساب</Th><Th>النوع</Th><Th>مدين</Th><Th>دائن</Th><Th>الرصيد</Th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.code} className="border-b border-primary/5">
              <Td className="font-mono text-xs">{r.code}</Td><Td className="font-bold">{r.name}</Td><Td className="text-primary/60">{r.type}</Td>
              <Td>{money(r.debit)}</Td><Td>{money(r.credit)}</Td>
              <Td className={`font-bold ${r.net >= 0 ? 'text-primary' : 'text-red-600'}`}>{money(Math.abs(r.net))} {r.net >= 0 ? 'مدين' : 'دائن'}</Td>
            </tr>
          ))}
          <tr className="bg-primary/4 font-display font-bold"><Td colSpan={3}>الإجمالي</Td><Td>{money(rows.reduce((s, r) => s + r.debit, 0))}</Td><Td>{money(rows.reduce((s, r) => s + r.credit, 0))}</Td><Td>{money(td)} / {money(tc)}</Td></tr>
        </tbody>
      </TableWrap>
    </Section>
  )
}

function GeneralLedger({ entries, accounts, acc, setAcc, opening, money, accName }) {
  const lines = []
  for (const j of [...entries].sort((a, b) => (a.date + a.id).localeCompare(b.date + b.id))) {
    for (const l of j.lines || []) if (l.account === acc) lines.push({ date: j.date, id: j.id, memo: j.memo, label: l.label, debit: Number(l.debit) || 0, credit: Number(l.credit) || 0 })
  }
  const openB = (opening[acc] || { debit: 0, credit: 0 })
  let run = openB.debit - openB.credit
  const rows = lines.map((l) => { run += l.debit - l.credit; return { ...l, balance: run } })
  return (
    <Section title="دفتر الأستاذ العام">
      <div className="mb-3 no-print">
        <Field label="الحساب">
          <Select value={acc} onChange={(e) => setAcc(e.target.value)}>
            {accounts.map((a) => <option key={a.code} value={a.code}>{a.code} — {a.name}</option>)}
          </Select>
        </Field>
      </div>
      <div className="text-sm font-bold text-primary mb-2">الحساب: {acc} — {accName(acc)} · رصيد افتتاحي: {money(Math.abs(run - lines.reduce((s, l) => s + l.debit - l.credit, 0)))}</div>
      <TableWrap>
        <thead><tr className="border-b border-primary/10 bg-primary/3"><Th>التاريخ</Th><Th>القيد</Th><Th>البيان</Th><Th>مدين</Th><Th>دائن</Th><Th>الرصيد</Th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-primary/5">
              <Td>{r.date}</Td><Td className="font-mono text-xs">{r.id}</Td><Td className="max-w-[320px] truncate">{r.memo}{r.label ? ` — ${r.label}` : ''}</Td>
              <Td className="font-bold">{r.debit ? money(r.debit) : ''}</Td><Td className="font-bold">{r.credit ? money(r.credit) : ''}</Td><Td>{money(r.balance)}</Td>
            </tr>
          ))}
        </tbody>
      </TableWrap>
      {rows.length === 0 && <Empty text="لا حركة على هذا الحساب في الفترة" />}
    </Section>
  )
}

function BalanceSheet({ accounts, bal, balanceOf, periodNet, to, money }) {
  const assets = accounts.filter((a) => a.type === 'أصول').map((a) => ({ ...a, v: balanceOf(bal, a.code) }))
  const liabs = accounts.filter((a) => a.type === 'التزامات').map((a) => ({ ...a, v: balanceOf(bal, a.code) }))
  const equity = accounts.filter((a) => a.type === 'حقوق ملكية').map((a) => ({ ...a, v: balanceOf(bal, a.code) }))
  const ta = assets.reduce((s, a) => s + a.v, 0)
  const tl = liabs.reduce((s, a) => s + a.v, 0)
  const te = equity.reduce((s, a) => s + a.v, 0)
  return (
    <Section title={`الميزانية العمومية — كما في ${to}`}>
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <div className="text-xs font-bold text-primary/50 mb-1">الأصول</div>
          {assets.map((a) => <div key={a.code} className="flex justify-between border-b border-primary/5 py-1 text-sm"><span>{a.code} — {a.name}</span><b>{money(a.v)}</b></div>)}
          <div className="flex justify-between py-1.5 font-display font-bold text-primary border-b-2 border-primary/15"><span>إجمالي الأصول</span><span>{money(ta)}</span></div>
        </div>
        <div>
          <div className="text-xs font-bold text-primary/50 mb-1">الالتزامات</div>
          {liabs.map((a) => <div key={a.code} className="flex justify-between border-b border-primary/5 py-1 text-sm"><span>{a.code} — {a.name}</span><b>{money(a.v)}</b></div>)}
          <div className="flex justify-between py-1 font-bold border-b border-primary/10"><span>إجمالي الالتزامات</span><span>{money(tl)}</span></div>
          <div className="text-xs font-bold text-primary/50 mt-3 mb-1">حقوق الملكية</div>
          {equity.map((a) => <div key={a.code} className="flex justify-between border-b border-primary/5 py-1 text-sm"><span>{a.code} — {a.name}</span><b>{money(a.v)}</b></div>)}
          <div className="flex justify-between border-b border-primary/5 py-1 text-sm"><span>صافي ربح الفترة</span><b>{money(periodNet)}</b></div>
          <div className="flex justify-between py-1.5 font-display font-bold text-primary border-b-2 border-primary/15"><span>إجمالي الالتزامات وحقوق الملكية</span><span>{money(tl + te + periodNet)}</span></div>
        </div>
      </div>
      <p className="text-[11px] text-primary/45 mt-3">فرق التوازن: {money(ta - (tl + te + periodNet))} — يجب أن يكون صفراً (قيود مزدوجة متوازنة).</p>
    </Section>
  )
}

function IncomeStatement({ accounts, bal, balanceOf, revenue, expense, net, money }) {
  return (
    <Section title="قائمة الدخل">
      <div className="text-xs font-bold text-primary/50 mb-1">الإيرادات</div>
      {accounts.filter((a) => a.type === 'إيرادات').map((a) => (
        <div key={a.code} className="flex justify-between border-b border-primary/5 py-1 text-sm"><span>{a.name}</span><b>{money(balanceOf(bal, a.code))}</b></div>
      ))}
      <div className="flex justify-between py-1.5 font-bold text-primary border-b-2 border-primary/15"><span>إجمالي الإيرادات</span><span>{money(revenue)}</span></div>
      <div className="text-xs font-bold text-primary/50 mt-3 mb-1">المصروفات</div>
      {accounts.filter((a) => a.type === 'مصروفات').map((a) => (
        <div key={a.code} className="flex justify-between border-b border-primary/5 py-1 text-sm"><span>{a.name}</span><b>{money(balanceOf(bal, a.code))}</b></div>
      ))}
      <div className="flex justify-between py-1.5 font-bold text-primary border-b-2 border-primary/15"><span>إجمالي المصروفات</span><span>{money(expense)}</span></div>
      <div className={`flex justify-between pt-3 font-display font-bold text-base ${net >= 0 ? 'text-emerald-700' : 'text-red-600'}`}><span>صافي {net >= 0 ? 'الربح' : 'الخسارة'}</span><span>{money(Math.abs(net))}</span></div>
    </Section>
  )
}

function CashFlow({ entries, opening, money }) {
  const inMap = {}, outMap = {}
  for (const j of entries) for (const l of j.lines || []) {
    if (l.account !== '1110' && l.account !== '1120') continue
    const k = REF_LABEL[j.refType] || j.refType || 'أخرى'
    if (Number(l.debit)) inMap[k] = (inMap[k] || 0) + Number(l.debit)
    if (Number(l.credit)) outMap[k] = (outMap[k] || 0) + Number(l.credit)
  }
  const tin = Object.values(inMap).reduce((s, v) => s + v, 0)
  const tout = Object.values(outMap).reduce((s, v) => s + v, 0)
  return (
    <Section title="قائمة التدفق النقدي (الصندوق والبنك)">
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <div className="text-xs font-bold text-emerald-700 mb-1">التدفقات الداخلة</div>
          {Object.entries(inMap).map(([k, v]) => <div key={k} className="flex justify-between border-b border-primary/5 py-1 text-sm"><span>{k}</span><b>{money(v)}</b></div>)}
          <div className="flex justify-between py-1.5 font-bold border-b-2 border-primary/15"><span>إجمالي الداخل</span><span className="text-emerald-700">{money(tin)}</span></div>
        </div>
        <div>
          <div className="text-xs font-bold text-red-600 mb-1">التدفقات الخارجة</div>
          {Object.entries(outMap).map(([k, v]) => <div key={k} className="flex justify-between border-b border-primary/5 py-1 text-sm"><span>{k}</span><b>{money(v)}</b></div>)}
          <div className="flex justify-between py-1.5 font-bold border-b-2 border-primary/15"><span>إجمالي الخارج</span><span className="text-red-600">{money(tout)}</span></div>
        </div>
      </div>
      <div className="mt-3 text-sm space-y-1">
        <div className="flex justify-between"><span>رصيد النقدية أول الفترة</span><b>{money(opening)}</b></div>
        <div className="flex justify-between"><span>صافي حركة الفترة</span><b>{money(tin - tout)}</b></div>
        <div className="flex justify-between font-display font-bold text-primary border-t-2 border-primary/15 pt-1"><span>رصيد النقدية آخر الفترة</span><b>{money(opening + tin - tout)}</b></div>
      </div>
    </Section>
  )
}

function AgedReceivables({ invoices, claims, to, money, ledgerAr }) {
  const BUCKETS = ['0-30', '31-60', '61-90', 'أكثر من 90']
  const mk = () => ({ '0-30': 0, '31-60': 0, '61-90': 0, 'أكثر من 90': 0 })
  const patients = mk(), insurers = mk()
  const t = new Date(to + 'T00:00:00')
  for (const inv of invoices) {
    if (String(inv.date) > to) continue
    const collected = inv.collected != null ? Number(inv.collected) : (inv.status === 'مدفوعة' ? Number(inv.total) : 0)
    const outstanding = Number(inv.total) - collected
    if (outstanding <= 0.5) continue
    const days = Math.floor((t - new Date(String(inv.date) + 'T00:00:00')) / 86400000)
    const b = days <= 30 ? '0-30' : days <= 60 ? '31-60' : days <= 90 ? '61-90' : 'أكثر من 90'
    const insurerPart = Math.min(Number(inv.insurerShare) || 0, outstanding)
    const patientPart = outstanding - insurerPart
    if (patientPart > 0) patients[b] += patientPart
    if (insurerPart > 0) insurers[b] += insurerPart
  }
  // تحويلات شركات التأمين المسددة تُخصم من أقدم الشرائح (مطابقة لحساب 1130 في الدفتر)
  let remitted = (claims || []).filter((c) => c.status === 'مسددة' && c.remittanceAt).reduce((s, c) => s + (Number(c.approvedAmount) || 0), 0)
  const insurerAdj = { ...insurers }
  for (const b of ['أكثر من 90', '61-90', '31-60', '0-30']) {
    if (remitted <= 0) break
    const take = Math.min(remitted, insurerAdj[b])
    insurerAdj[b] -= take
    remitted -= take
  }
  const rowTotal = (o) => BUCKETS.reduce((s, b) => s + o[b], 0)
  const total = rowTotal(patients) + rowTotal(insurerAdj)
  return (
    <Section title={`أعمار الذمم المدينة — كما في ${to}`} note={`الذمم = إجمالي الفاتورة ناقص المحصل، مع خصم تحويلات شركات التأمين المسددة. الرصيد مطابق لحساب 1130 في دفتر الأستاذ: ${money(ledgerAr)}.`}>
      <TableWrap>
        <thead><tr className="border-b border-primary/10 bg-primary/3"><Th>الجهة</Th>{BUCKETS.map((b) => <Th key={b}>{b} يوم</Th>)}<Th>الإجمالي</Th></tr></thead>
        <tbody>
          <tr className="border-b border-primary/5"><Td className="font-bold">مرضى (نقدي)</Td>{BUCKETS.map((b) => <Td key={b}>{money(patients[b])}</Td>)}<Td className="font-bold">{money(rowTotal(patients))}</Td></tr>
          <tr className="border-b border-primary/5"><Td className="font-bold">شركات التأمين</Td>{BUCKETS.map((b) => <Td key={b}>{money(insurerAdj[b])}</Td>)}<Td className="font-bold">{money(rowTotal(insurerAdj))}</Td></tr>
          <tr className="bg-primary/4 font-display font-bold"><Td>الإجمالي</Td>{BUCKETS.map((b) => <Td key={b}>{money(patients[b] + insurerAdj[b])}</Td>)}<Td>{money(total)}</Td></tr>
        </tbody>
      </TableWrap>
      <p className="text-[11px] text-primary/45 mt-2">فرق مقابل حساب 1130: {money(total - ledgerAr)}</p>
    </Section>
  )
}

function Daybook({ entries, money }) {
  const rows = [...entries].sort((a, b) => (a.date + a.id).localeCompare(b.date + b.id))
  const td = rows.reduce((s, j) => s + (j.lines || []).reduce((x, l) => x + (Number(l.debit) || 0), 0), 0)
  return (
    <Section title="دفتر اليومية">
      <TableWrap>
        <thead><tr className="border-b border-primary/10 bg-primary/3"><Th>القيد</Th><Th>التاريخ</Th><Th>البيان</Th><Th>المرجع</Th><Th>مدين</Th><Th>دائن</Th></tr></thead>
        <tbody>
          {rows.map((j) => {
            const d = (j.lines || []).reduce((s, l) => s + (Number(l.debit) || 0), 0)
            const c = (j.lines || []).reduce((s, l) => s + (Number(l.credit) || 0), 0)
            return (
              <tr key={j.id} className="border-b border-primary/5">
                <Td className="font-mono text-xs">{j.id}</Td><Td>{j.date}</Td><Td className="max-w-[340px] truncate">{j.memo}</Td>
                <Td className="text-xs">{j.refId ? `${REF_LABEL[j.refType] || j.refType} ${j.refId}` : ''}</Td>
                <Td className="font-bold">{money(d)}</Td><Td className="font-bold">{money(c)}</Td>
              </tr>
            )
          })}
          <tr className="bg-primary/4 font-display font-bold"><Td colSpan={4}>الإجمالي</Td><Td>{money(td)}</Td><Td>{money(td)}</Td></tr>
        </tbody>
      </TableWrap>
      {rows.length === 0 && <Empty text="لا قيود في هذه الفترة" />}
    </Section>
  )
}

function VatReport({ entries, invoices, from, to, money }) {
  const vat = vatPct()
  let output = 0, input = 0
  for (const j of entries) for (const l of j.lines || []) {
    if (l.account !== '2110') continue
    output += Number(l.credit) || 0
    input += Number(l.debit) || 0
  }
  const invs = invoices.filter((i) => i.date >= from && i.date <= to)
  const taxable = invs.reduce((s, i) => s + (Number(i.subtotal) || 0), 0)
  const invVat = invs.reduce((s, i) => s + (Number(i.vat) || 0), 0)
  return (
    <Section title={`تقرير ضريبة القيمة المضافة ${vat}%`} note="ضريبة المخرجات من قيود الفواتير (حساب 2110). فواتير الموردين مسجلة بإجماليها دون فصل ضريبة المدخلات، لذلك ضريبة المدخلات صفر في هذا الدفتر التجريبي.">
      <div className="space-y-1.5 text-sm">
        <div className="flex justify-between border-b border-primary/5 py-1"><span>عدد الفواتير في الفترة</span><b>{invs.length}</b></div>
        <div className="flex justify-between border-b border-primary/5 py-1"><span>الوعاء الخاضع للضريبة (قبل الضريبة)</span><b>{money(taxable)}</b></div>
        <div className="flex justify-between border-b border-primary/5 py-1"><span>ضريبة المخرجات (على المبيعات)</span><b>{money(output)}</b></div>
        <div className="flex justify-between border-b border-primary/5 py-1"><span>ضريبة المدخلات (على المشتريات)</span><b>{money(input)}</b></div>
        <div className="flex justify-between font-display font-bold text-primary border-t-2 border-primary/15 pt-2"><span>صافي الضريبة المستحقة</span><b>{money(output - input)}</b></div>
        <div className="text-[11px] text-primary/45 pt-1">مجموع ضريبة الفواتير المسجلة: {money(invVat)} — مطابق لقيود حساب 2110.</div>
      </div>
    </Section>
  )
}

function ExpenseByCategory({ expenses, from, to, money }) {
  const rows = expenses.filter((e) => e.date >= from && e.date <= to)
  const m = {}
  for (const e of rows) {
    const x = m[e.category] || (m[e.category] = { n: 0, amt: 0 })
    x.n += 1; x.amt += Number(e.amount) || 0
  }
  const total = Object.values(m).reduce((s, x) => s + x.amt, 0)
  return (
    <Section title="المصروفات حسب الفئة">
      <TableWrap>
        <thead><tr className="border-b border-primary/10 bg-primary/3"><Th>الفئة</Th><Th>عدد المصروفات</Th><Th>الإجمالي</Th><Th>النسبة</Th></tr></thead>
        <tbody>
          {Object.entries(m).sort((a, b) => b[1].amt - a[1].amt).map(([k, v]) => (
            <tr key={k} className="border-b border-primary/5"><Td className="font-bold">{k}</Td><Td>{v.n}</Td><Td className="font-bold">{money(v.amt)}</Td><Td>{total ? Math.round((v.amt / total) * 100) : 0}%</Td></tr>
          ))}
          <tr className="bg-primary/4 font-display font-bold"><Td colSpan={2}>الإجمالي</Td><Td>{money(total)}</Td><Td>100%</Td></tr>
        </tbody>
      </TableWrap>
      {rows.length === 0 && <Empty text="لا مصروفات في هذه الفترة" />}
    </Section>
  )
}

function DoctorCommissions({ invoices, visits, rules, from, to, money }) {
  const { rows, total } = computeCommissions({ invoices, visits, rules, from, to })
  return (
    <Section title="عمولات الأطباء" note="تُحسب بقواعد الإدارة في شاشة عمولات الأطباء (أساس الحساب ونسبة أو مبلغ ثابت لكل نوع)، بعد استبعاد ضريبة القيمة المضافة.">
      <TableWrap>
        <thead><tr className="border-b border-primary/10 bg-primary/3"><Th>الطبيب</Th><Th>الأساس</Th><Th>فواتير</Th><Th>كشف نقدي (أساس → عمولة)</Th><Th>كشف تأمين (أساس → عمولة)</Th><Th>إجراءات (أساس → عمولة)</Th><Th>المستحق</Th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.doctor} className="border-b border-primary/5">
              <Td className="font-bold">{r.doctor}</Td>
              <Td className="text-xs text-primary/60">{BASES.find((b) => b.id === r.basis)?.label}</Td>
              <Td>{r.count}</Td>
              <Td className="text-xs">{money(Math.round(r.cash.amt))} → {money(Math.round(r.cash.due))}</Td>
              <Td className="text-xs">{money(Math.round(r.ins.amt))} → {money(Math.round(r.ins.due))}</Td>
              <Td className="text-xs">{money(Math.round(r.proc.amt))} → {money(Math.round(r.proc.due))}</Td>
              <Td className="font-bold text-primary">{money(r.due)}</Td>
            </tr>
          ))}
          <tr className="bg-primary/4 font-display font-bold"><Td colSpan={6}>الإجمالي المستحق</Td><Td>{money(total)}</Td></tr>
        </tbody>
      </TableWrap>
    </Section>
  )
}

function RevenueBreakdown({ invoices, visits, from, to, money, doctor = 'الكل' }) {
  const vatDiv = 1 + vatPct() / 100
  const visitDoctor = Object.fromEntries(visits.map((v) => [v.visitId, v]))
  if (doctor !== 'الكل') invoices = invoices.filter((i) => i.visitId && visitDoctor[i.visitId] && visitDoctor[i.visitId].doctor === doctor)
  const byDoctor = {}, byClinic = {}, byService = {}
  for (const inv of invoices) {
    if (inv.date < from || inv.date > to) continue
    const v = inv.visitId ? visitDoctor[inv.visitId] : null
    const net = (Number(inv.total) || 0) / vatDiv
    const doc = v ? v.doctor : 'بدون طبيب (معمل/أشعة/صيدلية)'
    byDoctor[doc] = (byDoctor[doc] || 0) + net
    const cl = v ? v.specialty : 'خدمات مباشرة'
    byClinic[cl] = (byClinic[cl] || 0) + net
    for (const l of inv.lines || []) {
      const k = deptOf(l.label)
      byService[k] = (byService[k] || 0) + ((Number(l.qty) || 1) * (Number(l.price) || 0)) / vatDiv
    }
  }
  const table = (title, m) => {
    const total = Object.values(m).reduce((s, v) => s + v, 0)
    return (
      <div className="mb-4">
        <div className="text-xs font-bold text-primary/60 mb-1">{title}</div>
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3"><Th>البند</Th><Th>الإيراد (بدون ضريبة)</Th><Th>النسبة</Th></tr></thead>
          <tbody>
            {Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
              <tr key={k} className="border-b border-primary/5"><Td className="font-bold">{k}</Td><Td>{money(v)}</Td><Td>{total ? Math.round((v / total) * 100) : 0}%</Td></tr>
            ))}
            <tr className="bg-primary/4 font-display font-bold"><Td>الإجمالي</Td><Td>{money(total)}</Td><Td>100%</Td></tr>
          </tbody>
        </TableWrap>
      </div>
    )
  }
  return (
    <Section title={doctor === 'الكل' ? 'الإيرادات حسب الطبيب والعيادة والخدمة' : `أداء الطبيب — ${doctor}`}>
      {doctor !== 'الكل' && (() => {
        const mine = visits.filter((v) => v.doctor === doctor)
        const invCount = invoices.length
        const total = invoices.reduce((s, i) => s + (Number(i.total) || 0) / vatDiv, 0)
        return (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
            <div className="rounded-xl border border-primary/10 p-2.5"><div className="text-[10px] text-primary/50 font-bold">عدد الزيارات</div><div className="font-bold text-primary">{mine.length}</div></div>
            <div className="rounded-xl border border-primary/10 p-2.5"><div className="text-[10px] text-primary/50 font-bold">عدد الفواتير</div><div className="font-bold text-primary">{invCount}</div></div>
            <div className="rounded-xl border border-primary/10 p-2.5"><div className="text-[10px] text-primary/50 font-bold">إيراد الطبيب (بدون ضريبة)</div><div className="font-bold text-emerald-700">{money(total)}</div></div>
            <div className="rounded-xl border border-primary/10 p-2.5"><div className="text-[10px] text-primary/50 font-bold">متوسط الزيارة</div><div className="font-bold text-primary">{money(mine.length ? total / mine.length : 0)}</div></div>
          </div>
        )
      })()}
      {table('حسب الطبيب', byDoctor)}
      {table('حسب العيادة / التخصص', byClinic)}
      {table('حسب الخدمة', byService)}
    </Section>
  )
}
