// الأدوار والصلاحيات — صلاحية لكل صفحة ولكل إجراء (عرض/إضافة/تعديل/حذف/تصدير/طباعة/اعتماد/سداد)
import { useEffect, useState } from 'react'
import { ShieldCheck, Plus, Trash2, Check, Users, Save } from 'lucide-react'
import { db } from '../../lib/api'
import { Card, Btn, Empty, Spinner, Modal, Field, Input, TableWrap, Th, Td } from '../ui'
import { can } from '../../lib/session'

export const PERM_PAGES = [
  ['patients', 'المرضى'], ['bookings', 'الحجوزات'], ['visits', 'الزيارات'], ['orders', 'التحاليل والأشعة'],
  ['invoices', 'الفواتير'], ['claims', 'التأمين والمطالبات'], ['purchases', 'المشتريات'], ['suppliers', 'الموردون'],
  ['pharmacy', 'الصيدلية والمخزون'], ['moves', 'حركات المخزون'], ['locations', 'مواقع المخزون'],
  ['employees', 'الموظفون'], ['payroll', 'المرتبات'], ['leaves', 'الإجازات'], ['tickets', 'تذاكر السفر'],
  ['attendance', 'الحضور والبصمة'], ['shifts', 'المناوبات'], ['commissions', 'عمولات الأطباء'],
  ['expenses', 'المصروفات'], ['journal', 'اليومية والمحاسبة'], ['accounts', 'دليل الحسابات'],
  ['reports', 'التقارير'], ['messages', 'الرسائل'], ['users', 'المستخدمون'], ['roles', 'الأدوار والصلاحيات'],
  ['settings', 'الإعدادات'], ['audit', 'سجل التدقيق'], ['myhr', 'ملفي الوظيفي'],
]
export const PERM_ACTIONS = [['view', 'عرض'], ['add', 'إضافة'], ['edit', 'تعديل'], ['del', 'حذف'],
  ['export', 'تصدير'], ['print', 'طباعة'], ['approve', 'اعتماد'], ['pay', 'سداد/تحصيل']]

const blank = () => Object.fromEntries(PERM_ACTIONS.map(([k]) => [k, false]))

export default function RolesTab() {
  const [roles, setRoles] = useState(null)
  const [users, setUsers] = useState([])
  const [active, setActive] = useState(null)
  const [draft, setDraft] = useState(null)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [form, setForm] = useState({ id: '', name: '' })

  const load = () => Promise.all([db.list('roles'), db.list('users')])
    .then(([r, u]) => {
      setRoles(r)
      setUsers(u)
      const pick = r.find((x) => x.id === (active && active.id)) || r[0]
      setActive(pick || null)
      setDraft(pick ? JSON.parse(JSON.stringify(pick.perms || {})) : {})
    })
    .catch(() => setRoles([]))

  useEffect(() => { load() }, [])

  const pickRole = (r) => { setActive(r); setDraft(JSON.parse(JSON.stringify(r.perms || {}))); setMsg(''); setErr('') }
  const cell = (page, action) => {
    const set = draft[page] || draft['*'] || {}
    return !!set[action]
  }
  const toggle = (page, action) => {
    setDraft((d) => {
      const next = JSON.parse(JSON.stringify(d))
      const set = next[page] || {}
      set[action] = !cell(page, action)
      next[page] = set
      return next
    })
    setMsg('')
  }
  const setRow = (page, on) => {
    setDraft((d) => {
      const next = JSON.parse(JSON.stringify(d))
      next[page] = on ? Object.fromEntries(PERM_ACTIONS.map(([k]) => [k, true])) : blank()
      return next
    })
    setMsg('')
  }

  async function save() {
    setErr('')
    try {
      await db.update('roles', active.id, { name: active.name, perms: draft })
      setMsg('تم حفظ صلاحيات الدور')
      load()
    } catch (e) { setErr(e.message) }
  }

  async function createRole() {
    setErr('')
    const id = String(form.id || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '')
    if (!id || !form.name.trim()) { setErr('اكتب كود الدور واسمه'); return }
    try {
      await db.insert('roles', { id, name: form.name.trim(), system: false, perms: {} })
      setShowNew(false)
      setForm({ id: '', name: '' })
      await load()
      setMsg('تم إنشاء الدور — فعّل له الصلاحيات ثم احفظ')
    } catch (e) { setErr(e.message) }
  }

  async function removeRole(r) {
    setErr('')
    try { await db.remove('roles', r.id); await load(); setMsg('تم حذف الدور') } catch (e) { setErr(e.message) }
  }

  if (!roles) return <Spinner />
  const assigned = (r) => users.filter((u) => u.role === r.id).length

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <ShieldCheck className="text-primary" size={20} />
        <h2 className="font-display font-bold text-xl text-primary">الأدوار والصلاحيات</h2>
        <span className="text-xs text-primary/50">صلاحية لكل صفحة ولكل إجراء — تُطبَّق في الواجهة وعلى الخادم</span>
        {can('add','roles') && (<Btn onClick={() => { setShowNew(true); setErr('') }} className="ms-auto"><Plus size={15} /> دور جديد</Btn>)}
      </div>

      {msg && <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-2.5 text-sm text-emerald-800 font-semibold flex items-center gap-2"><Check size={15} /> {msg}</div>}
      {err && <div className="bg-red-50 border border-red-200 rounded-2xl px-4 py-2.5 text-sm text-red-700 font-semibold">{err}</div>}

      <div className="grid gap-3 lg:grid-cols-[260px_1fr]">
        <Card className="p-2">
          <div className="space-y-1">
            {roles.map((r) => (
              <button key={r.id} onClick={() => pickRole(r)}
                className={`w-full text-start px-3 py-2 rounded-xl text-sm font-bold transition flex items-center gap-2 ${active && active.id === r.id ? 'bg-primary text-white' : 'hover:bg-primary/6 text-primary/80'}`}>
                <span className="flex-1 truncate">{r.name}</span>
                <span className={`text-[10px] flex items-center gap-0.5 ${active && active.id === r.id ? 'text-white/70' : 'text-primary/40'}`}><Users size={10} /> {assigned(r)}</span>
                {r.system ? <span className={`text-[9px] px-1.5 py-0.5 rounded ${active && active.id === r.id ? 'bg-white/20' : 'bg-primary/8'}`}>أساسي</span> : null}
              </button>
            ))}
          </div>
        </Card>

        {active ? (
          <Card className="p-3">
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <div className="font-display font-bold text-primary">{active.name}</div>
              <span className="text-[11px] text-primary/40 font-mono" dir="ltr">{active.id}</span>
              <span className="text-[11px] text-primary/50">· {assigned(active)} مستخدم</span>
              <div className="ms-auto flex items-center gap-2">
                {!active.system && can('del','roles') && <Btn variant="ghost" onClick={() => removeRole(active)}><Trash2 size={14} /> حذف الدور</Btn>}
                {can('edit','roles') && (<Btn onClick={save}><Save size={14} /> حفظ الصلاحيات</Btn>)}
              </div>
            </div>
            {active.perms && active.perms['*'] && (
              <div className="mb-2 text-[11px] bg-primary/5 rounded-xl px-3 py-2 text-primary/70">
                هذا الدور يملك كل الصلاحيات على كل الصفحات (صلاحية شاملة). لتخصيصه، فعّل صفوف الصفحات أدناه.
              </div>
            )}
            <TableWrap>
              <thead>
                <tr>
                  <Th>الصفحة</Th>
                  {PERM_ACTIONS.map(([k, l]) => <Th key={k} className="text-center">{l}</Th>)}
                  <Th className="text-center">الكل</Th>
                </tr>
              </thead>
              <tbody>
                {PERM_PAGES.map(([pid, label]) => {
                  const all = PERM_ACTIONS.every(([a]) => cell(pid, a))
                  return (
                    <tr key={pid} className="border-b border-primary/5 hover:bg-primary/2">
                      <Td className="font-bold text-xs">{label}</Td>
                      {PERM_ACTIONS.map(([a]) => (
                        <Td key={a} className="text-center">
                          <input type="checkbox" checked={cell(pid, a)} onChange={() => toggle(pid, a)} className="w-4 h-4 accent-primary cursor-pointer" />
                        </Td>
                      ))}
                      <Td className="text-center">
                        <input type="checkbox" checked={all} onChange={() => setRow(pid, !all)} className="w-4 h-4 accent-primary cursor-pointer" />
                      </Td>
                    </tr>
                  )
                })}
              </tbody>
            </TableWrap>
            <div className="text-[11px] text-primary/50 mt-2">
              ملاحظة: «عرض» تتحكم في ظهور الصفحة، و«إضافة/تعديل/حذف» تتحكم في الأزرار وعلى الخادم، و«اعتماد/سداد» للأزرار الحساسة (اعتماد مطالبة أو إجازة، سداد مورد، تحصيل فاتورة، ترحيل مرتبات)، و«تصدير/طباعة» لأزرار Excel و PDF والطباعة.
            </div>
          </Card>
        ) : <Card className="p-6"><Empty text="لا توجد أدوار" /></Card>}
      </div>

      {showNew && (
        <Modal title="دور جديد" onClose={() => setShowNew(false)}>
          <div className="space-y-3">
            <Field label="كود الدور (حروف إنجليزية)" required>
              <Input value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} placeholder="cashier" dir="ltr" />
            </Field>
            <Field label="اسم الدور" required>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="أمين صندوق" />
            </Field>
            {err && <div className="text-xs text-red-600 font-semibold">{err}</div>}
            <div className="flex justify-end gap-2">
              <Btn variant="ghost" onClick={() => setShowNew(false)}>إلغاء</Btn>
              {can('add','roles') && (<Btn onClick={createRole}><Plus size={14} /> إنشاء</Btn>)}
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
