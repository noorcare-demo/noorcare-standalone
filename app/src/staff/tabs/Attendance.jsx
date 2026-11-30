import { useEffect, useMemo, useState } from 'react'
import { Plus, Save, Trash2, Clock3 } from 'lucide-react'
import { db } from '../../lib/api'
import { Card, Btn, Badge, Empty, Spinner, Modal, Field, Input, TableWrap, Th, Td, money } from '../ui'
import { can } from '../../lib/session'

// المناوبات وقواعد الحضور: المدير يعرف المناوبات وقواعد خصم التأخير والغياب، وتغذي مسير المرتبات
export default function AttendanceTab() {
  const [shifts, setShifts] = useState(null)
  const [attendance, setAttendance] = useState([])
  const [attlog, setAttlog] = useState([])
  const [employees, setEmployees] = useState([])
  const [settings, setSettings] = useState(null)
  const [showShift, setShowShift] = useState(false)
  const [month, setMonth] = useState('2026-11')
  const [saved, setSaved] = useState('')

  const load = () => {
    Promise.all([db.list('shifts'), db.list('attendance'), db.list('employees'), db.list('settings')])
      .then(([sh, at, em, st]) => { setShifts(sh); setAttendance(at); setEmployees(em); setSettings(st[0]) })
    db.list('attlog').then((r) => setAttlog(r.sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || ''))))).catch(() => {})
      .catch(() => setShifts([]))
  }
  useEffect(() => { load() }, [])

  const months = useMemo(() => [...new Set(attendance.map((a) => a.month))].sort().reverse(), [attendance])
  useEffect(() => { if (months.length && !months.includes(month)) setMonth(months[0]) }, [months, month])

  if (!shifts || !settings) return <Spinner />
  const rules = settings.attendance || { latePerMinute: 5, graceMinutes: 10, absenceDivisor: 30 }
  const empById = Object.fromEntries(employees.map((e) => [e.empId, e]))

  function dedPreview(a) {
    const e = empById[a.empId]
    if (!e) return 0
    const gross = (e.salary || 0) + Math.round((e.salary || 0) * 0.25) + Math.round((e.salary || 0) * 0.10) + (e.otherAllowance || 0)
    const lateMin = Math.max(0, (a.lateMinutes || 0) - rules.graceMinutes * (a.lateCount || 0))
    return Math.round(lateMin * rules.latePerMinute) + Math.round((a.absenceDays || 0) * (gross / (rules.absenceDivisor || 30)))
  }

  async function saveRules(patch) {
    const attendanceRules = { ...rules, ...patch }
    setSettings({ ...settings, attendance: attendanceRules })
    await db.update('settings', 'main', { attendance: attendanceRules })
    setSaved('rules')
    setTimeout(() => setSaved(''), 1500)
  }

  async function removeShift(s) {
    if (!window.confirm(`حذف مناوبة ${s.name}؟`)) return
    await db.remove('shifts', s.shiftId)
    load()
  }

  const rows = attendance.filter((a) => a.month === month)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">المناوبات وقواعد الحضور</h2>
        {can('add','attendance') && (<Btn onClick={() => setShowShift(true)}><Plus size={15} /> مناوبة جديدة</Btn>)}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {shifts.map((s) => (
          <Card key={s.shiftId} className="p-3">
            <div className="flex items-center justify-between">
              <div className="font-bold text-primary flex items-center gap-1.5"><Clock3 size={14} /> {s.name}</div>
              {can('del','attendance') && (<button onClick={() => removeShift(s)} className="text-red-400 hover:text-red-600 p-1"><Trash2 size={13} /></button>)}
            </div>
            <div className="text-sm mt-1" dir="ltr">{s.from} – {s.to}</div>
            <div className="text-xs text-primary/60">{s.workdays} · سماح تأخير {s.graceMinutes} دقيقة</div>
          </Card>
        ))}
      </div>

      <Card className="p-4 space-y-3">
        <h3 className="font-bold text-primary">قواعد الخصم (تغذي مسير المرتبات تلقائياً) {saved === 'rules' && <span className="text-emerald-600 text-xs">✓ حُفظ</span>}</h3>
        <div className="grid grid-cols-3 gap-3">
          <Field label="خصم دقيقة التأخير (بعد السماح)">
            <Input type="number" min="0" value={rules.latePerMinute} dir="ltr"
              onChange={(e) => setSettings({ ...settings, attendance: { ...rules, latePerMinute: Number(e.target.value) || 0 } })}
              onBlur={() => saveRules({ latePerMinute: rules.latePerMinute })} />
          </Field>
          <Field label="دقائق السماح لكل مرة تأخير">
            <Input type="number" min="0" value={rules.graceMinutes} dir="ltr"
              onChange={(e) => setSettings({ ...settings, attendance: { ...rules, graceMinutes: Number(e.target.value) || 0 } })}
              onBlur={() => saveRules({ graceMinutes: rules.graceMinutes })} />
          </Field>
          <Field label="قسمة الراتب اليومي (لخصم الغياب)">
            <Input type="number" min="1" value={rules.absenceDivisor} dir="ltr"
              onChange={(e) => setSettings({ ...settings, attendance: { ...rules, absenceDivisor: Number(e.target.value) || 30 } })}
              onBlur={() => saveRules({ absenceDivisor: rules.absenceDivisor })} />
          </Field>
        </div>
        <p className="text-[11px] text-primary/50">خصم التأخير = (دقائق التأخير − السماح × عدد المرات) × قيمة الدقيقة. خصم الغياب = أيام الغياب × (إجمالي الراتب ÷ القسمة).</p>
      </Card>

      <div className="flex items-center justify-between">
        <h3 className="font-bold text-primary">سجل الحضور الشهري</h3>
        <select value={month} onChange={(e) => setMonth(e.target.value)} className="rounded-xl border border-primary/15 bg-white px-3 py-2 text-sm" dir="ltr">
          {months.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </div>
      <Card>
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>الكود</Th><Th>الموظف</Th><Th>مرات التأخير</Th><Th>دقائق التأخير</Th><Th>أيام الغياب</Th><Th>الخصم المحتسب (يطبق في المسير)</Th>
          </tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id} className="border-b border-primary/5 hover:bg-primary/2">
                <Td className="font-mono text-xs">{a.empId}</Td>
                <Td className="font-bold">{a.name}</Td>
                <Td>{a.lateCount ? <Badge color="amber">{a.lateCount}</Badge> : '—'}</Td>
                <Td>{a.lateMinutes || '—'}</Td>
                <Td>{a.absenceDays ? <Badge color="red">{a.absenceDays}</Badge> : '—'}</Td>
                <Td className={dedPreview(a) ? 'text-red-600 font-bold' : ''}>{dedPreview(a) ? money(dedPreview(a)) : '—'}</Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        {rows.length === 0 && <Empty text="لا يوجد سجل حضور لهذا الشهر" />}
      </Card>

      <div className="flex items-center justify-between">
        <h3 className="font-bold text-primary">سجل البصمة اليومي (محاكاة جهاز البصمة)</h3>
      </div>
      <Card>
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>الموظف</Th><Th>التاريخ</Th><Th>حضور</Th><Th>انصراف</Th><Th>التأخير</Th><Th>الطريقة</Th>
          </tr></thead>
          <tbody>
            {attlog.map((r) => (
              <tr key={r.id} className="border-b border-primary/5">
                <Td className="font-bold">{r.name}</Td>
                <Td dir="ltr">{r.date}</Td>
                <Td dir="ltr">{r.in}</Td>
                <Td dir="ltr">{r.out || '—'}</Td>
                <Td>{r.lateMinutes > 0 ? <span className="text-amber-700 font-bold">{r.lateMinutes} دقيقة</span> : '—'}</Td>
                <Td className="text-xs text-primary/50">{r.method}</Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        {attlog.length === 0 && <Empty text="لا توجد بصمات مسجلة — تُسجل من شاشة «بصمة الحضور»" />}
      </Card>

      {showShift && <NewShift onClose={() => setShowShift(false)} onSaved={() => { setShowShift(false); load() }} />}
    </div>
  )
}

function NewShift({ onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', from: '09:00', to: '17:00', workdays: 'السبت – الخميس', graceMinutes: 10 })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true)
    try { await db.insert('shifts', { ...form, graceMinutes: Number(form.graceMinutes) || 0 }); onSaved() } catch { setBusy(false) }
  }
  return (
    <Modal title="مناوبة جديدة" onClose={onClose}>
      <div className="space-y-3">
        <Field label="اسم المناوبة" required><Input value={form.name} onChange={set('name')} placeholder="الفترة الصباحية" /></Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="من"><Input type="time" value={form.from} onChange={set('from')} dir="ltr" /></Field>
          <Field label="إلى"><Input type="time" value={form.to} onChange={set('to')} dir="ltr" /></Field>
          <Field label="سماح (دقيقة)"><Input type="number" min="0" value={form.graceMinutes} onChange={set('graceMinutes')} dir="ltr" /></Field>
        </div>
        <Field label="أيام العمل"><Input value={form.workdays} onChange={set('workdays')} /></Field>
        <div className="flex gap-2 pt-1">
          {can('edit','attendance') && (<Btn onClick={save} disabled={busy || !form.name} className="flex-1">حفظ المناوبة</Btn>)}
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}
