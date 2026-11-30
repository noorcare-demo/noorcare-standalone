import { useEffect, useMemo, useState } from 'react'
import { Plus, Pencil } from 'lucide-react'
import { db } from '../../lib/api'
import ListToolbar, { applyFilters } from '../ListToolbar'
import { Card, Btn, Empty, Spinner, Modal, Field, Input, Select, TableWrap, Th, Td, money } from '../ui'

const EMPTY_FORM = { name: '', role: '', department: 'الإدارة', phone: '', salary: '', hireDate: '' }

export default function EmployeesTab() {
  const [rows, setRows] = useState(null)
  const [edit, setEdit] = useState(null)
  const [dept, setDept] = useState('الكل')
  const [q, setQ] = useState('')

  const load = () => db.list('employees').then((r) => setRows(r.sort((a, b) => a.empId.localeCompare(b.empId)))).catch(() => setRows([]))
  useEffect(() => { load() }, [])

  const depts = useMemo(() => ['الكل', ...new Set((rows || []).map((e) => e.department))], [rows])
  if (!rows) return <Spinner />
  const filtered = applyFilters(dept === 'الكل' ? rows : rows.filter((e) => e.department === dept), q, {},
    (e) => `${e.empId || ''} ${e.name || ''} ${e.role || ''} ${e.department || ''} ${e.phone || ''} ${e.nationalId || ''}`)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">الموظفون <span className="text-sm text-primary/50">({rows.length})</span></h2>
        <div className="flex gap-2 items-center">
          <Select value={dept} onChange={(e) => setDept(e.target.value)} className="!w-40">
            {depts.map((d) => <option key={d}>{d}</option>)}
          </Select>
          <Btn onClick={() => setEdit('new')}><Plus size={15} /> موظف جديد</Btn>
        </div>
      </div>

      <ListToolbar
        q={q} setQ={setQ} placeholder="ابحث بالاسم أو الكود أو الوظيفة أو الهاتف"
        filters={[{ key: 'department', options: depts.filter((d) => d !== 'الكل') }]}
        value={dept === 'الكل' ? {} : { department: dept }} onChange={(k, v) => (k ? setDept(v) : setDept('الكل'))}
        exportName={`employees-${new Date().toISOString().slice(0, 10)}`} exportTitle="الموظفون"
        exportHeaders={['الكود', 'الاسم', 'الوظيفة', 'القسم', 'الهاتف', 'المرتب الأساسي', 'تاريخ التعيين']}
        exportRows={filtered.map((e) => [e.empId, e.name, e.role, e.department, e.phone, e.salary, e.hireDate])}
      />

      <Card>
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>الكود</Th><Th>الاسم</Th><Th>الوظيفة</Th><Th>القسم</Th><Th>الهاتف</Th><Th>المرتب الأساسي</Th><Th>تاريخ التعيين</Th><Th></Th>
          </tr></thead>
          <tbody>
            {filtered.map((e) => (
              <tr key={e.empId} className="border-b border-primary/5 hover:bg-primary/2">
                <Td className="font-mono text-xs">{e.empId}</Td>
                <Td className="font-bold">{e.name}</Td>
                <Td>{e.role}</Td>
                <Td>{e.department}</Td>
                <Td dir="ltr" className="text-start">{e.phone || '—'}</Td>
                <Td>{money(e.salary)}</Td>
                <Td dir="ltr" className="text-start">{e.hireDate || '—'}</Td>
                <Td><Btn size="sm" variant="ghost" onClick={() => setEdit(e)}><Pencil size={13} /></Btn></Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        {filtered.length === 0 && <Empty />}
      </Card>

      {edit && <EmpForm row={edit === 'new' ? null : edit} depts={depts.slice(1)} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load() }} />}
    </div>
  )
}

function EmpForm({ row, depts, onClose, onSaved }) {
  const [form, setForm] = useState(row ? { ...EMPTY_FORM, ...row } : EMPTY_FORM)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function save() {
    setError('')
    if (!form.name.trim() || !form.role.trim()) { setError('الاسم والوظيفة مطلوبان'); return }
    setBusy(true)
    try {
      const payload = { ...form, salary: Number(form.salary) || 0 }
      if (row) await db.update('employees', row.empId, payload)
      else await db.insert('employees', payload)
      onSaved()
    } catch (e) { setError(e.message); setBusy(false) }
  }

  return (
    <Modal title={row ? `تعديل ${row.name}` : 'موظف جديد'} onClose={onClose}>
      <div className="space-y-3">
        <Field label="الاسم" required><Input value={form.name} onChange={set('name')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="الوظيفة" required><Input value={form.role} onChange={set('role')} /></Field>
          <Field label="القسم">
            <Select value={form.department} onChange={set('department')}>
              {[...new Set([...depts, 'الإدارة', 'التمريض', 'المعمل', 'الأشعة', 'الصيدلية', 'المالية', 'الخدمات'])].map((d) => <option key={d}>{d}</option>)}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="الهاتف"><Input value={form.phone || ''} onChange={set('phone')} dir="ltr" /></Field>
          <Field label="المرتب الأساسي"><Input type="number" min="0" value={form.salary} onChange={set('salary')} dir="ltr" /></Field>
        </div>
        <Field label="تاريخ التعيين"><Input type="date" value={form.hireDate || ''} onChange={set('hireDate')} dir="ltr" /></Field>
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="flex gap-2 pt-1">
          <Btn onClick={save} disabled={busy} className="flex-1">حفظ</Btn>
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}
