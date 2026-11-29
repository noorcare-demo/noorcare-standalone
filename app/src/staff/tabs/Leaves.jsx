import { useEffect, useState } from 'react'
import { Plus, Check, X } from 'lucide-react'
import { db } from '../../lib/api'
import { Card, Btn, Badge, Empty, Spinner, Modal, Field, Input, Select, TableWrap, Th, Td } from '../ui'

const TYPES = ['إجازة سنوية', 'إجازة مرضية', 'إجازة بدون أجر', 'إجازة زواج', 'إجازة حج', 'إجازة طارئة']

export default function LeavesTab() {
  const [rows, setRows] = useState(null)
  const [showNew, setShowNew] = useState(false)

  const load = () => db.list('leaves').then((r) => setRows(r.sort((a, b) => b.leaveId.localeCompare(a.leaveId)))).catch(() => setRows([]))
  useEffect(() => { load() }, [])

  if (!rows) return <Spinner />

  async function setStatus(l, status) {
    await db.update('leaves', l.leaveId, { status })
    load()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">الإجازات <span className="text-sm text-primary/50">({rows.length})</span></h2>
        <Btn onClick={() => setShowNew(true)}><Plus size={15} /> طلب إجازة</Btn>
      </div>

      <Card>
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>الطلب</Th><Th>الموظف</Th><Th>النوع</Th><Th>من</Th><Th>إلى</Th><Th>الأيام</Th><Th>الحالة</Th><Th></Th>
          </tr></thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.leaveId} className="border-b border-primary/5 hover:bg-primary/2">
                <Td className="font-mono text-xs">{l.leaveId}</Td>
                <Td className="font-bold">{l.name}</Td>
                <Td>{l.type}</Td>
                <Td dir="ltr" className="text-start">{l.from}</Td>
                <Td dir="ltr" className="text-start">{l.to}</Td>
                <Td>{l.days}</Td>
                <Td><Badge>{l.status}</Badge></Td>
                <Td>
                  {l.status === 'قيد الانتظار' && (
                    <div className="flex gap-1">
                      <Btn size="sm" variant="success" onClick={() => setStatus(l, 'معتمدة')}><Check size={13} /></Btn>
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

      {showNew && <NewLeave onClose={() => setShowNew(false)} onSaved={() => { setShowNew(false); load() }} />}
    </div>
  )
}

function NewLeave({ onClose, onSaved }) {
  const [employees, setEmployees] = useState([])
  const [form, setForm] = useState({ empId: '', type: TYPES[0], from: '', to: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { db.list('employees').then(setEmployees).catch(() => {}) }, [])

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
          <Btn onClick={save} disabled={busy} className="flex-1">تقديم الطلب</Btn>
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}
