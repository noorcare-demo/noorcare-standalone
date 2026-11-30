import { useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, FileText, Upload, Trash2, Download } from 'lucide-react'
import { db } from '../../lib/api'
import ListToolbar, { applyFilters } from '../ListToolbar'
import { Card, Btn, Empty, Spinner, Modal, Field, Input, Select, TableWrap, Th, Td, money } from '../ui'
import { can } from '../../lib/session'

const EMPTY_FORM = {
  name: '', role: '', department: 'الإدارة', phone: '', salary: '', hireDate: '',
  email: '', nationalId: '', nationality: 'سعودي', birthDate: '', gender: 'ذكر', maritalStatus: 'أعزب',
  iqamaExpiry: '', passportNo: '', contractType: 'محدد المدة', contractEnd: '',
  bankIban: '', qualification: '', emergencyName: '', emergencyPhone: '', address: '', notes: '',
  cvName: '', cvData: '', cvUploadedAt: '',
}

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
          {can('add','employees') && (<Btn onClick={() => setEdit('new')}><Plus size={15} /> موظف جديد</Btn>)}
        </div>
      </div>

      <ListToolbar
        page="employees"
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
                <Td>
                  <div className="flex gap-1">
                    {e.cvData ? (
                      <a href={e.cvData} download={e.cvName || `${e.name}-cv.pdf`} className="p-1.5 rounded-lg hover:bg-primary/8 text-primary" title="تحميل السيرة الذاتية"><FileText size={14} /></a>
                    ) : <span className="p-1.5 text-primary/20" title="لا توجد سيرة ذاتية"><FileText size={14} /></span>}
                    {can('edit','employees') && (<Btn size="sm" variant="ghost" onClick={() => setEdit(e)}><Pencil size={13} /></Btn>)}
                  </div>
                </Td>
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
        <div className="grid grid-cols-2 gap-3">
          <Field label="تاريخ التعيين"><Input type="date" value={form.hireDate || ''} onChange={set('hireDate')} dir="ltr" /></Field>
          <Field label="البريد الإلكتروني"><Input value={form.email || ''} onChange={set('email')} dir="ltr" /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="رقم الهوية / الإقامة"><Input value={form.nationalId || ''} onChange={set('nationalId')} dir="ltr" /></Field>
          <Field label="الجنسية"><Input value={form.nationality || ''} onChange={set('nationality')} /></Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="تاريخ الميلاد"><Input type="date" value={form.birthDate || ''} onChange={set('birthDate')} dir="ltr" /></Field>
          <Field label="الحالة الاجتماعية"><Select value={form.maritalStatus || 'أعزب'} onChange={set('maritalStatus')}>{['أعزب', 'متزوج', 'مطلق', 'أرمل'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
          <Field label="النوع"><Select value={form.gender || 'ذكر'} onChange={set('gender')}><option>ذكر</option><option>أنثى</option></Select></Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="انتهاء الإقامة"><Input type="date" value={form.iqamaExpiry || ''} onChange={set('iqamaExpiry')} dir="ltr" /></Field>
          <Field label="رقم الجواز"><Input value={form.passportNo || ''} onChange={set('passportNo')} dir="ltr" /></Field>
          <Field label="نوع العقد"><Select value={form.contractType || 'محدد المدة'} onChange={set('contractType')}>{['محدد المدة', 'غير محدد المدة', 'تحت التجربة'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="نهاية العقد"><Input type="date" value={form.contractEnd || ''} onChange={set('contractEnd')} dir="ltr" /></Field>
          <Field label="الآيبان البنكي"><Input value={form.bankIban || ''} onChange={set('bankIban')} dir="ltr" placeholder="SA00 0000 0000 0000" /></Field>
        </div>
        <Field label="المؤهل العلمي"><Input value={form.qualification || ''} onChange={set('qualification')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="جهة الاتصال للطوارئ"><Input value={form.emergencyName || ''} onChange={set('emergencyName')} /></Field>
          <Field label="هاتف الطوارئ"><Input value={form.emergencyPhone || ''} onChange={set('emergencyPhone')} dir="ltr" /></Field>
        </div>
        <Field label="العنوان"><Input value={form.address || ''} onChange={set('address')} /></Field>
        <Field label="ملاحظات"><Input value={form.notes || ''} onChange={set('notes')} /></Field>
        <div className="rounded-xl border border-primary/10 p-3 space-y-2">
          <div className="text-xs font-bold text-primary/60 flex items-center gap-1"><FileText size={13} /> السيرة الذاتية (PDF)</div>
          {form.cvData ? (
            <div className="flex items-center justify-between gap-2 text-xs bg-primary/4 rounded-lg px-3 py-2">
              <span className="font-semibold text-primary truncate">{form.cvName || 'cv.pdf'}</span>
              <div className="flex gap-1">
                <a href={form.cvData} target="_blank" rel="noreferrer" className="px-2 py-1 rounded-lg bg-white border border-primary/10 font-bold">عرض</a>
                <a href={form.cvData} download={form.cvName || 'cv.pdf'} className="px-2 py-1 rounded-lg bg-white border border-primary/10 font-bold">تحميل</a>
                <button type="button" onClick={() => setForm({ ...form, cvData: '', cvName: '', cvUploadedAt: '' })} className="px-2 py-1 rounded-lg bg-white border border-red-200 text-red-600 font-bold"><Trash2 size={12} /></button>
              </div>
            </div>
          ) : (
            <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-dashed border-primary/25 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/5">
              <Upload size={13} /> رفع سيرة ذاتية PDF
              <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={async (e) => {
                const f = e.target.files && e.target.files[0]
                if (!f) return
                if (f.size > 3 * 1024 * 1024) { setError('حجم الملف أكبر من 3 ميجا — اضغط الملف أولاً'); return }
                const data = await new Promise((res) => { const rd = new FileReader(); rd.onload = () => res(rd.result); rd.readAsDataURL(f) })
                setForm({ ...form, cvData: data, cvName: f.name, cvUploadedAt: new Date().toISOString() })
                e.target.value = ''
              }} />
            </label>
          )}
          <p className="text-[11px] text-primary/40">تُحفظ السيرة الذاتية مع ملف الموظف وتظهر كأيقونة في جدول الموظفين.</p>
        </div>
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="flex gap-2 pt-1">
          {can('edit','employees') && (<Btn onClick={save} disabled={busy} className="flex-1">حفظ</Btn>)}
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}
