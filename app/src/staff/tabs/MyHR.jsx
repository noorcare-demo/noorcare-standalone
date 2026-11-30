import { useEffect, useMemo, useState } from 'react'
import { IdCard, CalendarOff, Plane, Percent, Wallet, Plus, XCircle } from 'lucide-react'
import { db } from '../../lib/api'
import { getSettings } from '../../lib/settings'
import { Card, Btn, Badge, Empty, Spinner, Modal, Field, Input, Select, TableWrap, Th, Td, money } from '../ui'
import { can } from '../../lib/session'

const LEAVE_TYPES = ['إجازة سنوية', 'إجازة مرضية', 'إجازة طارئة', 'إجازة بدون أجر']
const YEAR = 2026

export default function MyHRTab({ user }) {
  const [me, setMe] = useState(null)
  const [leaves, setLeaves] = useState([])
  const [tickets, setTickets] = useState([])
  const [slips, setSlips] = useState([])
  const [commission, setCommission] = useState(null)
  const [showLeave, setShowLeave] = useState(false)
  const [error, setError] = useState('')

  const load = () => {
    if (!user.empId) { setMe(false); return }
    Promise.all([
      db.list('employees'),
      db.list('leaves').catch(() => []),
      db.list('tickets').catch(() => []),
      db.list('payroll').catch(() => []),
      db.list('commissions').catch(() => []),
    ]).then(([emps, lv, tk, pr, cm]) => {
      setMe(emps.find((e) => e.empId === user.empId) || false)
      setLeaves(lv.sort((a, b) => b.leaveId.localeCompare(a.leaveId)))
      setTickets(tk.sort((a, b) => b.ticketId.localeCompare(a.ticketId)))
      setSlips(pr.sort((a, b) => b.month.localeCompare(a.month)))
      setCommission(cm[0] || null)
    }).catch(() => setMe(false))
  }
  useEffect(() => { load() }, [])

  const balances = useMemo(() => {
    if (!me) return null
    const s = getSettings()
    const L = s.leave || { annual: 21, annualSenior: 30, seniorYears: 5, sick: 30, emergency: 7 }
    const years = me.hireDate ? (Date.now() - new Date(me.hireDate).getTime()) / (365.25 * 864e5) : 0
    const annualEnt = years >= L.seniorYears ? L.annualSenior : L.annual
    const used = { 'إجازة سنوية': 0, 'إجازة مرضية': 0, 'إجازة طارئة': 0 }
    for (const l of leaves) {
      if (l.status === 'معتمدة' && String(l.from || '').startsWith(String(YEAR)) && used[l.type] != null) used[l.type] += l.days || 0
    }
    return [
      { type: 'إجازة سنوية', ent: annualEnt, used: used['إجازة سنوية'] },
      { type: 'إجازة مرضية', ent: L.sick, used: used['إجازة مرضية'] },
      { type: 'إجازة طارئة', ent: L.emergency, used: used['إجازة طارئة'] },
    ]
  }, [me, leaves])

  const ticketBalance = useMemo(() => {
    if (!me) return null
    const ent = me.ticketsPerYear ?? 1
    const used = tickets.filter((t) => t.year === YEAR && ['معتمدة', 'مصروفة'].includes(t.status)).length
    return { ent, used, left: Math.max(0, ent - used) }
  }, [me, tickets])

  if (me === null) return <Spinner />
  if (me === false) return <Empty text="هذا الحساب غير مرتبط بسجل موظف — راجع مدير النظام" />

  async function requestTicket() {
    setError('')
    try { await db.insert('tickets', { year: YEAR, type: 'تذكرة سنوية', notes: '' }); load() } catch (e) { setError(e.message) }
  }
  async function cancelTicket(t) {
    setError('')
    try { await db.update('tickets', t.ticketId, { status: 'ملغاة' }); load() } catch (e) { setError(e.message) }
  }
  async function cancelLeave(l) {
    setError('')
    try { await db.update('leaves', l.leaveId, { status: 'ملغاة' }); load() } catch (e) { setError(e.message) }
  }

  const latestSlip = slips[0]

  return (
    <div className="space-y-4">
      <h2 className="font-display font-bold text-xl text-primary">ملفي الوظيفي</h2>
      {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4 space-y-2">
          <h3 className="font-bold text-primary flex items-center gap-2"><IdCard size={16} /> البيانات الشخصية والوظيفية</h3>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
            <Row k="الاسم" v={me.name} /><Row k="الكود" v={me.empId} mono />
            <Row k="المسمى / الرتبة" v={me.role} /><Row k="القسم" v={me.department} />
            <Row k="تاريخ التعيين" v={me.hireDate} mono /><Row k="الهاتف" v={me.phone} mono />
            <Row k="الرقم الوطني" v={me.nationalId || '—'} mono /><Row k="العنوان" v={me.address || '—'} />
          </div>
        </Card>

        <Card className="p-4 space-y-2">
          <h3 className="font-bold text-primary flex items-center gap-2"><Wallet size={16} /> الراتب الحالي</h3>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
            <Row k="الأساسي" v={money(me.salary)} />
            <Row k="بدلات ثابتة أخرى" v={money(me.otherAllowance || 0)} />
            {latestSlip && <Row k={`صافي ${latestSlip.month}`} v={money(latestSlip.net)} bold />}
          </div>
          {commission && (
            <div className="mt-2 bg-secondary/8 border border-secondary/20 rounded-xl px-3 py-2 text-xs">
              <b className="flex items-center gap-1 text-secondary"><Percent size={13} /> عمولتك كطبيب</b>
              <span className="text-primary/70">كشف نقدي {commission.cashPct}% · كشف تأمين {commission.insPct}% · إجراءات {commission.procPct}% — من صافي المحصل بعد الضريبة.</span>
            </div>
          )}
        </Card>
      </div>

      <Card className="p-4">
        <h3 className="font-bold text-primary mb-2">المسار الوظيفي</h3>
        <div className="space-y-2">
          {(me.jobHistory || []).map((j, i) => (
            <div key={i} className="flex items-center gap-3 text-sm border-r-2 border-primary/20 pr-3">
              <div className="flex-1">
                <b>{j.title}</b> <span className="text-xs text-primary/50">({j.grade})</span>
                <div className="text-xs text-primary/50" dir="ltr">{j.from} ← {j.to || 'حتى الآن'}</div>
              </div>
              <div className="font-bold text-primary">{money(j.salary)}</div>
            </div>
          ))}
          {(!me.jobHistory || !me.jobHistory.length) && <div className="text-xs text-primary/40">لا يوجد سجل وظيفي سابق</div>}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-primary flex items-center gap-2"><CalendarOff size={16} /> رصيد الإجازات ({YEAR})</h3>
            {can('add','myhr') && (<Btn size="sm" onClick={() => setShowLeave(true)}><Plus size={13} /> طلب إجازة</Btn>)}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(balances || []).map((b) => (
              <div key={b.type} className="bg-primary/3 rounded-xl p-2.5 text-center">
                <div className="text-[11px] text-primary/60 font-bold">{b.type.replace('إجازة ', '')}</div>
                <div className="font-display font-bold text-primary text-lg">{b.ent - b.used}<span className="text-xs text-primary/40">/{b.ent}</span></div>
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            {leaves.slice(0, 5).map((l) => (
              <div key={l.leaveId} className="flex items-center justify-between text-xs border-b border-primary/5 pb-1.5">
                <span>{l.type} · {l.days} يوم <span dir="ltr" className="text-primary/50">{l.from} ← {l.to}</span></span>
                <span className="flex items-center gap-1">
                  <Badge color={l.status === 'معتمدة' ? 'green' : l.status === 'مرفوضة' || l.status === 'ملغاة' ? 'red' : 'amber'}>{l.status}</Badge>
                  {l.status === 'قيد المراجعة' && <button onClick={() => cancelLeave(l)} className="text-red-400 hover:text-red-600" title="إلغاء الطلب"><XCircle size={13} /></button>}
                </span>
              </div>
            ))}
            {!leaves.length && <div className="text-xs text-primary/40">لا توجد طلبات إجازة</div>}
          </div>
        </Card>

        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-primary flex items-center gap-2"><Plane size={16} /> تذاكر السفر ({YEAR})</h3>
            {can('add','myhr') && (<Btn size="sm" onClick={requestTicket} disabled={!ticketBalance || ticketBalance.left === 0}><Plus size={13} /> طلب تذكرة</Btn>)}
          </div>
          {ticketBalance && (
            <div className="bg-primary/3 rounded-xl p-2.5 text-center">
              <div className="text-[11px] text-primary/60 font-bold">الرصيد المتاح هذا العام</div>
              <div className="font-display font-bold text-primary text-lg">{ticketBalance.left}<span className="text-xs text-primary/40">/{ticketBalance.ent} تذكرة</span></div>
            </div>
          )}
          <div className="space-y-1.5">
            {tickets.slice(0, 5).map((t) => (
              <div key={t.ticketId} className="flex items-center justify-between text-xs border-b border-primary/5 pb-1.5">
                <span>{t.type} · {t.year} {t.notes ? `· ${t.notes}` : ''}</span>
                <span className="flex items-center gap-1">
                  <Badge color={t.status === 'مصروفة' ? 'green' : t.status === 'معتمدة' ? 'blue' : t.status === 'مرفوضة' || t.status === 'ملغاة' ? 'red' : 'amber'}>{t.status}</Badge>
                  {t.status === 'مطلوبة' && <button onClick={() => cancelTicket(t)} className="text-red-400 hover:text-red-600" title="إلغاء الطلب"><XCircle size={13} /></button>}
                </span>
              </div>
            ))}
            {!tickets.length && <div className="text-xs text-primary/40">لا توجد طلبات تذاكر</div>}
          </div>
        </Card>
      </div>

      <Card>
        <h3 className="font-bold text-primary p-4 pb-2">قسائم الراتب</h3>
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>القسيمة</Th><Th>الشهر</Th><Th>الأساسي</Th><Th>البدلات</Th><Th>التأمينات</Th><Th>استقطاعات الحضور</Th><Th>الصافي</Th><Th>مكافأة نهاية الخدمة (مخصص شهري)</Th>
          </tr></thead>
          <tbody>
            {slips.map((p) => (
              <tr key={p.payslipId} className="border-b border-primary/5 hover:bg-primary/2">
                <Td className="font-mono text-xs">{p.payslipId}</Td>
                <Td dir="ltr" className="text-start">{p.month}</Td>
                <Td>{money(p.basic)}</Td>
                <Td className="text-emerald-700">{money(p.allowance)}</Td>
                <Td className="text-red-600">{money(p.gosiEmp || 0)}</Td>
                <Td className="text-red-600">{money(p.attDeductions || 0)}</Td>
                <Td className="font-bold">{money(p.net)}</Td>
                <Td className="text-primary/60">{money(p.eosAccrual || 0)}</Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        {!slips.length && <Empty text="لا توجد قسائم راتب بعد" />}
      </Card>

      {showLeave && <NewLeave onClose={() => setShowLeave(false)} onSaved={() => { setShowLeave(false); load() }} />}
    </div>
  )
}

function Row({ k, v, mono, bold }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-primary/50 text-xs">{k}</span>
      <span className={`${mono ? 'font-mono text-xs' : ''} ${bold ? 'font-bold text-primary' : ''}`} dir={mono ? 'ltr' : undefined}>{v}</span>
    </div>
  )
}

function NewLeave({ onClose, onSaved }) {
  const [form, setForm] = useState({ type: 'إجازة سنوية', from: '', to: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const days = form.from && form.to
    ? Math.max(0, Math.round((new Date(form.to) - new Date(form.from)) / 864e5) + 1)
    : 0

  async function save() {
    setError('')
    if (!days) { setError('حدد تاريخ البداية والنهاية'); return }
    setBusy(true)
    try {
      await db.insert('leaves', { type: form.type, from: form.from, to: form.to, days })
      onSaved()
    } catch (e) { setError(e.message); setBusy(false) }
  }

  return (
    <Modal title="طلب إجازة" onClose={onClose}>
      <div className="space-y-3">
        <Field label="نوع الإجازة" required>
          <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {LEAVE_TYPES.map((t) => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="من" required><Input type="date" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} dir="ltr" /></Field>
          <Field label="إلى" required><Input type="date" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} dir="ltr" /></Field>
        </div>
        {days > 0 && <p className="text-xs text-primary/60">المدة: <b>{days}</b> يوم — يذهب الطلب للمدير للاعتماد.</p>}
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="flex gap-2 pt-1">
          {can('add','myhr') && (<Btn onClick={save} disabled={busy || !days} className="flex-1">إرسال الطلب</Btn>)}
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}
