import { useEffect, useState } from 'react'
import { Plus, KeyRound, MailCheck, UserX, UserCheck, Trash2 } from 'lucide-react'
import { db } from '../../lib/api'
import { Card, Btn, Badge, Empty, Spinner, Modal, Field, Input, Select, TableWrap, Th, Td } from '../ui'
import { can } from '../../lib/session'

const ROLE_LABEL = { admin: 'مدير النظام', doctor: 'طبيب', reception: 'استقبال', accountant: 'محاسب', employee: 'موظف' }
const ROLE_COLOR = { admin: 'red', doctor: 'green', reception: 'blue', accountant: 'amber', employee: 'gray' }

export default function UsersTab({ user }) {
  const [rows, setRows] = useState(null)
  const [employees, setEmployees] = useState([])
  const [showNew, setShowNew] = useState(false)
  const [resetFor, setResetFor] = useState(null)
  const [error, setError] = useState('')
  const [roles, setRoles] = useState([])

  const load = () => db.list('users').then(setRows).catch(() => setRows([]))
  useEffect(() => { load(); db.list('employees').then(setEmployees).catch(() => {}); db.list('roles').then(setRoles).catch(() => {}) }, [])

  async function patch(username, p) {
    setError('')
    try { await db.update('users', username, p); load() } catch (e) { setError(e.message) }
  }
  async function remove(u) {
    if (!window.confirm(`حذف المستخدم ${u.username}؟`)) return
    setError('')
    try { await db.remove('users', u.username); load() } catch (e) { setError(e.message) }
  }

  if (!rows) return <Spinner />

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">المستخدمون والصلاحيات <span className="text-sm text-primary/50">({rows.length})</span></h2>
        {can('add','users') && (<Btn onClick={() => setShowNew(true)}><Plus size={15} /> مستخدم جديد</Btn>)}
      </div>
      {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

      <Card>
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>اسم المستخدم</Th><Th>الاسم</Th><Th>الدور / الصلاحية</Th><Th>مرتبط بموظف</Th><Th>الدعوة</Th><Th>الحالة</Th><Th></Th>
          </tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.username} className="border-b border-primary/5 hover:bg-primary/2">
                <Td className="font-mono text-xs" dir="ltr">{u.username}</Td>
                <Td className="font-bold">{u.name}</Td>
                <Td>
                  <Select value={u.role} onChange={(e) => patch(u.username, { role: e.target.value })} className="!py-1 !px-2 text-xs w-auto inline-block">
                    {(roles.length ? roles : Object.entries(ROLE_LABEL).map(([k, v]) => ({ id: k, name: v }))).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </Select>
                </Td>
                <Td className="text-xs">{u.empId ? `${u.empId}` : '—'}</Td>
                <Td>
                  {u.inviteStatus === 'مرسلة'
                    ? <Badge color="green">أُرسلت {u.invitedAt ? u.invitedAt.slice(0, 10) : ''}</Badge>
                    : can('edit','users') && <Btn size="sm" variant="ghost" onClick={() => patch(u.username, { inviteStatus: 'مرسلة', invitedAt: new Date().toISOString() })}><MailCheck size={13} /> إرسال دعوة</Btn>}
                </Td>
                <Td>{u.active ? <Badge color="green">نشط</Badge> : <Badge color="red">موقوف</Badge>}</Td>
                <Td>
                  <div className="flex gap-1 justify-end">
                    {can('edit','users') && <Btn size="sm" variant="ghost" title="إعادة تعيين كلمة المرور" onClick={() => setResetFor(u)}><KeyRound size={13} /></Btn>}
                    {can('edit','users') && (u.active
                      ? <Btn size="sm" variant="ghost" title="إيقاف" onClick={() => patch(u.username, { active: false })}><UserX size={13} /></Btn>
                      : <Btn size="sm" variant="ghost" title="تفعيل" onClick={() => patch(u.username, { active: true })}><UserCheck size={13} /></Btn>)}
                    {can('del','users') && u.username !== 'admin' && u.username !== user.username && (
                      <Btn size="sm" variant="ghost" title="حذف" onClick={() => remove(u)}><Trash2 size={13} className="text-red-500" /></Btn>
                    )}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        {rows.length === 0 && <Empty />}
      </Card>

      {showNew && <NewUser employees={employees} onClose={() => setShowNew(false)} onSaved={() => { setShowNew(false); load() }} />}
      {resetFor && <ResetPw u={resetFor} onClose={() => setResetFor(null)} onSaved={() => { setResetFor(null); setError('') }} />}
    </div>
  )
}

function NewUser({ employees, onClose, onSaved }) {
  const [form, setForm] = useState({ username: '', name: '', role: 'employee', empId: '', password: '' })
  const [roles, setRoles] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  useEffect(() => { db.list('roles').then(setRoles).catch(() => {}) }, [])

  async function save() {
    setError(''); setBusy(true)
    try {
      await db.insert('users', { ...form, empId: form.empId || null })
      onSaved()
    } catch (e) { setError(e.message); setBusy(false) }
  }

  return (
    <Modal title="مستخدم جديد" onClose={onClose}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="اسم المستخدم" required><Input value={form.username} onChange={set('username')} dir="ltr" placeholder="sara.ahmed" /></Field>
          <Field label="الاسم" required><Input value={form.name} onChange={set('name')} placeholder="سارة أحمد" /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="الدور / الصلاحية" required>
            <Select value={form.role} onChange={set('role')}>
              {(roles.length ? roles : Object.entries(ROLE_LABEL).map(([k, v]) => ({ id: k, name: v }))).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
          </Field>
          <Field label="مرتبط بموظف (للملف الوظيفي)">
            <Select value={form.empId} onChange={set('empId')}>
              <option value="">— بدون —</option>
              {employees.map((e) => <option key={e.empId} value={e.empId}>{e.name} — {e.role}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="كلمة مرور مؤقتة" required><Input type="text" value={form.password} onChange={set('password')} dir="ltr" placeholder="6 أحرف على الأقل" /></Field>
        <p className="text-[11px] text-primary/50">يمكن إرسال دعوة للمستخدم بعد الإنشاء من قائمة المستخدمين، وتغيير كلمة المرور في أي وقت.</p>
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="flex gap-2 pt-1">
          {can('add','users') && (<Btn onClick={save} disabled={busy || !form.username || !form.name || !form.password} className="flex-1">إنشاء المستخدم</Btn>)}
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}

function ResetPw({ u, onClose, onSaved }) {
  const [pw, setPw] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function save() {
    setError(''); setBusy(true)
    try { await db.update('users', u.username, { password: pw }); onSaved() } catch (e) { setError(e.message); setBusy(false) }
  }
  return (
    <Modal title={`إعادة تعيين كلمة مرور — ${u.name}`} onClose={onClose}>
      <div className="space-y-3">
        <Field label="كلمة المرور الجديدة" required><Input value={pw} onChange={(e) => setPw(e.target.value)} dir="ltr" placeholder="6 أحرف على الأقل" /></Field>
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="flex gap-2 pt-1">
          {can('edit','users') && (<Btn onClick={save} disabled={busy || pw.length < 6} className="flex-1">حفظ كلمة المرور</Btn>)}
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}
