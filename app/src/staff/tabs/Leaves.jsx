import { useEffect, useMemo, useState } from 'react'
import { Plus, Check, X, Plane, Receipt, FileText } from 'lucide-react'
import { db } from '../../lib/api'
import { getSettings } from '../../lib/settings'
import { Card, Btn, Badge, Empty, Spinner, Modal, Field, Input, Select, TableWrap, Th, Td } from '../ui'
import { can } from '../../lib/session'

const TYPES = ['إجازة سنوية', 'إجازة مرضية', 'إجازة بدون أجر', 'إجازة زواج', 'إجازة حج', 'إجازة طارئة']
const PENDING = ['قيد الانتظار', 'قيد المراجعة']
const YEAR = 2026

export default function LeavesTab() {
  const [rows, setRows] = useState(null)
  const [tickets, setTickets] = useState([])
  const [employees, setEmployees] = useState([])
  const [view, setView] = useState('requests')
  const [showNew, setShowNew] = useState(false)
  const [ticketInv, setTicketInv] = useState(null)
  const [ticketForm, setTicketForm] = useState({ amount: '', date: new Date().toISOString().slice(0, 10) })
  const [ticketErr, setTicketErr] = useState('')
  const [ticketBusy, setTicketBusy] = useState(false)
  const [ticketDone, setTicketDone] = useState('')

  const load = () => {
    Promise.all([db.list('leaves'), db.list('tickets'), db.list('employees')])
      .then(([lv, tk, em]) => {
        setRows(lv.sort((a, b) => b.leaveId.localeCompare(a.leaveId)))
        setTickets(tk.sort((a, b) => b.ticketId.localeCompare(a.ticketId)))
        setEmployees(em.sort((a, b) => a.empId.localeCompare(b.empId)))
      })
      .catch(() => setRows([]))
  }
  useEffect(() => { load() }, [])

  const balances = useMemo(() => {
    if (!rows || !employees.length) return []
    const L = getSettings().leave || { annual: 21, annualSenior: 30, seniorYears: 5, sick: 30, emergency: 7 }
    return employees.map((e) => {
      const years = e.hireDate ? (Date.now() - new Date(e.hireDate).getTime()) / (365.25 * 864e5) : 0
      const ent = years >= L.seniorYears ? L.annualSenior : L.annual
      const used = rows.filter((l) => l.empId === e.empId && l.status === 'معتمدة' && String(l.from || '').startsWith(String(YEAR)) && l.type === 'إجازة سنوية')
        .reduce((s, l) => s + (l.days || 0), 0)
      const sickUsed = rows.filter((l) => l.empId === e.empId && l.status === 'معتمدة' && String(l.from || '').startsWith(String(YEAR)) && l.type === 'إجازة مرضية')
        .reduce((s, l) => s + (l.days || 0), 0)
      return { e, ent, used, sickUsed, sickEnt: L.sick }
    })
  }, [rows, employees])

  if (!rows) return <Spinner />

  async function setStatus(l, status) { await db.update('leaves', l.leaveId, { status }); load() }
  async function setTicket(t, status) { await db.update('tickets', t.ticketId, { status }); load() }

  const pendingCount = rows.filter((l) => PENDING.includes(l.status)).length + tickets.filter((t) => t.status === 'مطلوبة').length

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">الإجازات والتذاكر {pendingCount > 0 && <Badge color="amber">{pendingCount} بانتظار الاعتماد</Badge>}</h2>
        <div className="flex gap-1.5">
          <button onClick={() => setView('requests')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${view === 'requests' ? 'bg-primary text-white' : 'bg-primary/6 text-primary/70 hover:bg-primary/12'}`}>طلبات الإجازات</button>
          <button onClick={() => setView('balances')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${view === 'balances' ? 'bg-primary text-white' : 'bg-primary/6 text-primary/70 hover:bg-primary/12'}`}>أرصدة الإجازات</button>
          <button onClick={() => setView('tickets')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${view === 'tickets' ? 'bg-primary text-white' : 'bg-primary/6 text-primary/70 hover:bg-primary/12'}`}>تذاكر السفر</button>
          {can('add','leaves') && (<Btn onClick={() => setShowNew(true)}><Plus size={15} /> طلب إجازة</Btn>)}
        </div>
      </div>

      {view === 'requests' && (
        <Card>
          <TableWrap>
            <thead><tr className="border-b border-primary/10 bg-primary/3">
              <Th>الطلب</Th><Th>الموظف</Th><Th>النوع</Th><Th>من</Th><Th>إلى</Th><Th>الأيام</Th><Th>الحالة</Th><Th></Th>
            </tr></thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.leaveId} className="border-b border-primary/5 hover:bg-primary/2">
                  <Td className="font-mono text-xs">{l.leaveId}</Td>
                  <Td className="font-bold">{l.name} <span className="font-mono text-[10px] text-primary/40">{l.empId}</span></Td>
                  <Td>{l.type}</Td>
                  <Td dir="ltr" className="text-start">{l.from}</Td>
                  <Td dir="ltr" className="text-start">{l.to}</Td>
                  <Td>{l.days}</Td>
                  <Td><Badge color={l.status === 'معتمدة' ? 'green' : PENDING.includes(l.status) ? 'amber' : 'red'}>{l.status}</Badge></Td>
                  <Td>
                    {PENDING.includes(l.status) && (
                      <div className="flex gap-1">
                        <Btn size="sm" variant="success" onClick={() => can('approve', 'leaves') && setStatus(l, 'معتمدة')}><Check size={13} /> اعتماد</Btn>
                        <Btn size="sm" variant="danger" onClick={() => setStatus(l, 'مرفوضة')}><X size={13} /></Btn>
                      </div>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          {rows.length === 0 && <Empty />}
        </Card>
      )}

      {view === 'balances' && (
        <Card>
          <TableWrap>
            <thead><tr className="border-b border-primary/10 bg-primary/3">
              <Th>الكود</Th><Th>الموظف</Th><Th>سنوات الخدمة</Th><Th>الاستحقاق السنوي</Th><Th>المستخدم (سنوية)</Th><Th>المتبقي</Th><Th>مرضية مستخدمة / {30}</Th>
            </tr></thead>
            <tbody>
              {balances.map(({ e, ent, used, sickUsed, sickEnt }) => {
                const years = e.hireDate ? Math.floor((Date.now() - new Date(e.hireDate).getTime()) / (365.25 * 864e5)) : 0
                return (
                  <tr key={e.empId} className="border-b border-primary/5 hover:bg-primary/2">
                    <Td className="font-mono text-xs">{e.empId}</Td>
                    <Td className="font-bold">{e.name} <span className="text-xs text-primary/40 font-normal">{e.role}</span></Td>
                    <Td>{years}</Td>
                    <Td>{ent} يوم</Td>
                    <Td>{used}</Td>
                    <Td className={`font-bold ${ent - used <= 3 ? 'text-amber-700' : 'text-emerald-700'}`}>{ent - used}</Td>
                    <Td>{sickUsed} / {sickEnt}</Td>
                  </tr>
                )
              })}
            </tbody>
          </TableWrap>
        </Card>
      )}

      {view === 'tickets' && (
        <Card>
          <TableWrap>
            <thead><tr className="border-b border-primary/10 bg-primary/3">
              <Th>الطلب</Th><Th>الموظف</Th><Th>السنة</Th><Th>النوع</Th><Th>ملاحظات</Th><Th>الرصيد السنوي</Th><Th>الحالة</Th><Th></Th>
            </tr></thead>
            <tbody>
              {tickets.map((t) => {
                const e = employees.find((x) => x.empId === t.empId)
                const ent = e?.ticketsPerYear ?? 1
                const usedY = tickets.filter((x) => x.empId === t.empId && x.year === t.year && ['معتمدة', 'مصروفة'].includes(x.status)).length
                return (
                  <tr key={t.ticketId} className="border-b border-primary/5 hover:bg-primary/2">
                    <Td className="font-mono text-xs">{t.ticketId}</Td>
                    <Td className="font-bold">{t.name} <span className="font-mono text-[10px] text-primary/40">{t.empId}</span></Td>
                    <Td>{t.year}</Td>
                    <Td>{t.type}</Td>
                    <Td className="text-xs">{t.notes || '—'}</Td>
                    <Td className="text-xs">{usedY}/{ent}</Td>
                    <Td><Badge color={t.status === 'مصروفة' ? 'green' : t.status === 'معتمدة' ? 'blue' : t.status === 'مطلوبة' ? 'amber' : 'red'}>{t.status}</Badge></Td>
                    <Td>
                      <div className="flex gap-1">
                        {t.status === 'مطلوبة' && (
                          <>
                            <Btn size="sm" variant="success" onClick={() => can('approve', 'tickets') && setTicket(t, 'معتمدة')}><Check size={13} /> اعتماد</Btn>
                            <Btn size="sm" variant="danger" onClick={() => setTicket(t, 'مرفوضة')}><X size={13} /></Btn>
                          </>
                        )}
                        {t.status === 'معتمدة' && <Btn size="sm" variant="secondary" onClick={() => setTicket(t, 'مصروفة')}><Plane size={13} /> صرف</Btn>}
                        {['مصروفة', 'معتمدة'].includes(t.status) && !t.invoiceId && (
                          <Btn size="sm" variant="ghost" onClick={() => { setTicketErr(''); setTicketDone(''); setTicketInv(t); setTicketForm({ amount: '', date: new Date().toISOString().slice(0, 10) }) }}><Receipt size={13} /> فاتورة على الشركة</Btn>
                        )}
                        {t.invoiceId && <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1"><FileText size={12} /> {t.invoiceId}</span>}
                      </div>
                    </Td>
                  </tr>
                )
              })}
            </tbody>
          </TableWrap>
          {tickets.length === 0 && <Empty text="لا توجد طلبات تذاكر" />}
        </Card>
      )}

      {ticketDone && <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 text-sm text-emerald-800 font-semibold">{ticketDone}</div>}

      {ticketInv && (
        <Modal title={`فاتورة تذكرة سفر على الشركة — ${ticketInv.ticketId}`} onClose={() => setTicketInv(null)}>
          <div className="space-y-3">
            <div className="rounded-xl bg-primary/4 p-3 text-sm space-y-1">
              <div className="flex justify-between"><span className="text-primary/60">الموظف</span><b>{ticketInv.name} ({ticketInv.empId})</b></div>
              <div className="flex justify-between"><span className="text-primary/60">نوع التذكرة</span><b>{ticketInv.type}</b></div>
              <div className="flex justify-between"><span className="text-primary/60">الحالة</span><b>{ticketInv.status}</b></div>
            </div>
            <Field label="قيمة التذكرة (ر.س)" required><Input type="number" min="0" step="0.01" value={ticketForm.amount} onChange={(e) => setTicketForm({ ...ticketForm, amount: e.target.value })} dir="ltr" /></Field>
            <Field label="تاريخ الفاتورة"><Input type="date" value={ticketForm.date} onChange={(e) => setTicketForm({ ...ticketForm, date: e.target.value })} dir="ltr" /></Field>
            <p className="text-[11px] text-primary/45 leading-relaxed">تُسجل كفاتورة على الشركة (بدون ضريبة) وتُرحّل على حساب الذمم 1130 مقابل إيراد تذاكر السفر 4040، وتبقى غير مدفوعة لحين سداد الشركة.</p>
            {ticketErr && <p className="text-xs text-red-600 font-semibold">{ticketErr}</p>}
            <div className="flex gap-2">
              {can('add','leaves') && (<Btn className="flex-1" disabled={ticketBusy} onClick={async () => {
                setTicketErr(''); setTicketBusy(true)
                try {
                  const res = await db.action('ticket-invoice', { ticketId: ticketInv.ticketId, amount: Number(ticketForm.amount), date: ticketForm.date })
                  setTicketInv(null); setTicketDone(`تم إنشاء الفاتورة ${res.invoice.id} بمبلغ ${res.invoice.total} ر.س على الشركة`)
                  load()
                } catch (e) { setTicketErr(e.message) } finally { setTicketBusy(false) }
              }}>إنشاء الفاتورة</Btn>)}
              <Btn variant="ghost" onClick={() => setTicketInv(null)}>إلغاء</Btn>
            </div>
          </div>
        </Modal>
      )}

      {showNew && <NewLeave employees={employees} onClose={() => setShowNew(false)} onSaved={() => { setShowNew(false); load() }} />}
    </div>
  )
}

function NewLeave({ employees, onClose, onSaved }) {
  const [form, setForm] = useState({ empId: '', type: TYPES[0], from: '', to: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const days = form.from && form.to
    ? Math.max(0, Math.round((new Date(form.to) - new Date(form.from)) / 864e5) + 1)
    : 0

  async function save() {
    setError('')
    if (!form.empId || !form.from || !form.to || days <= 0) { setError('اختر الموظف وفترة صحيحة'); return }
    setBusy(true)
    try {
      const e = employees.find((x) => x.empId === form.empId)
      await db.insert('leaves', { empId: e.empId, name: e.name, type: form.type, from: form.from, to: form.to, days, status: 'قيد الانتظار' })
      onSaved()
    } catch (err) { setError(err.message); setBusy(false) }
  }

  return (
    <Modal title="طلب إجازة جديد" onClose={onClose}>
      <div className="space-y-3">
        <Field label="الموظف" required>
          <Select value={form.empId} onChange={(e) => setForm({ ...form, empId: e.target.value })}>
            <option value="">— اختر الموظف —</option>
            {employees.map((e) => <option key={e.empId} value={e.empId}>{e.empId} — {e.name} ({e.role})</option>)}
          </Select>
        </Field>
        <Field label="نوع الإجازة"><Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>{TYPES.map((t) => <option key={t}>{t}</option>)}</Select></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="من" required><Input type="date" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} dir="ltr" /></Field>
          <Field label="إلى" required><Input type="date" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} dir="ltr" /></Field>
        </div>
        {days > 0 && <p className="text-xs text-primary/60 font-bold">المدة: {days} يوم</p>}
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="flex gap-2 pt-1">
          {can('add','leaves') && (<Btn onClick={save} disabled={busy} className="flex-1">تقديم الطلب</Btn>)}
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}
