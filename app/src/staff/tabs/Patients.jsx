import { useEffect, useState } from 'react'
import { Plus, Pencil, Search, FileText } from 'lucide-react'
import PatientCard from '../PatientCard'
import ListToolbar, { applyFilters } from '../ListToolbar'
import { db } from '../../lib/api'
import { Card, Btn, Badge, Empty, Spinner, Modal, Field, Input, Select, Textarea, TableWrap, Th, Td, money } from '../ui'
import { can } from '../../lib/session'

const EMPTY_FORM = { name: '', phone: '', nationalId: '', gender: 'ذكر', age: '', insurer: 'نقدي', notes: '' }

export default function PatientsTab({ user }) {
  const [rows, setRows] = useState(null)
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState(null) // null | 'new' | row
  const [card, setCard] = useState(null) // patient row for the medical file
  const [f, setF] = useState({})

  const load = () => db.list('patients').then((r) => setRows(r.sort((a, b) => a.mrn.localeCompare(b.mrn)))).catch(() => setRows([]))
  useEffect(() => { load() }, [])

  if (!rows) return <Spinner />
  const canEdit = user.role !== 'doctor' && can('edit', 'patients')
  const canAdd = user.role !== 'doctor' && can('add', 'patients')
  const filtered = applyFilters(rows, q, f, (p) => `${p.name || ''} ${p.mrn || ''} ${p.phone || ''} ${p.nationalId || ''} ${p.insurer || ''}`)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">المرضى <span className="text-sm text-primary/50">({rows.length})</span></h2>
        <div className="flex gap-2 items-center">
          {canAdd && <Btn onClick={() => setEdit('new')}><Plus size={15} /> مريض جديد</Btn>}
        </div>
      </div>

      <ListToolbar
        page="patients"
        q={q} setQ={setQ} placeholder="ابحث بالاسم أو رقم الملف أو الهاتف أو الهوية"
        filters={[
          { key: 'insurer', options: ['نقدي', 'التعاونية', 'بوبا العربية', 'ميدغلف', 'الراجحي تكافل', 'ملاذ'] },
          { key: 'gender', options: ['أنثى', 'ذكر'] },
        ]}
        value={f} onChange={(k, v) => (k ? setF({ ...f, [k]: v }) : setF({}))}
        chips={[
          { label: 'كل المرضى', active: !f.insurer && !f.gender, onClick: () => setF({}) },
          { label: 'نقدي', active: f.insurer === 'نقدي', onClick: () => setF({ ...f, insurer: 'نقدي' }) },
          { label: 'تأمين التعاونية', active: f.insurer === 'التعاونية', onClick: () => setF({ ...f, insurer: 'التعاونية' }) },
        ]}
        exportName={`patients-${new Date().toISOString().slice(0, 10)}`} exportTitle="قائمة المرضى"
        exportHeaders={['رقم الملف', 'الاسم', 'الهاتف', 'الهوية', 'النوع', 'السن', 'التأمين']}
        exportRows={filtered.map((p) => [p.mrn, p.name, p.phone, p.nationalId || '', p.gender || '', p.age ?? '', p.insurer || 'نقدي'])}
      />

      <Card>
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>كود المريض</Th><Th>الاسم</Th><Th>الهاتف</Th><Th>النوع</Th><Th>السن</Th><Th>التأمين</Th><Th></Th>
          </tr></thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.mrn} onClick={() => setCard(p)} className="border-b border-primary/5 hover:bg-primary/2 cursor-pointer" title="اضغط لفتح ملف المريض">
                <Td className="font-mono text-xs" >{p.mrn}</Td>
                <Td>
                  <div className="font-bold">{p.name}</div>
                  {p.nationalId && <div className="text-[11px] text-primary/40 mt-0.5" dir="ltr">ID {p.nationalId}</div>}
                </Td>
                <Td dir="ltr" className="text-start">{p.phone}</Td>
                <Td>{p.gender}</Td>
                <Td>{p.age}</Td>
                <Td>{p.insurer || 'نقدي'}</Td>
                <Td>
                  <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                    <Btn size="sm" variant="ghost" onClick={() => setCard(p)}><FileText size={13} /> ملف المريض</Btn>
                    {canEdit && <Btn size="sm" variant="ghost" onClick={() => setEdit(p)}><Pencil size={13} /></Btn>}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        {filtered.length === 0 && <Empty />}
      </Card>

      {edit && <PatientForm row={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load() }} />}
      {card && <PatientCard patient={card} onClose={() => setCard(null)} />}
    </div>
  )
}

function PatientForm({ row, onClose, onSaved }) {
  const [form, setForm] = useState(row ? { ...EMPTY_FORM, ...row } : EMPTY_FORM)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function save() {
    setError('')
    if (!form.name.trim() || !form.phone.trim()) { setError('الاسم ورقم الهاتف مطلوبان'); return }
    setBusy(true)
    try {
      const payload = { ...form, age: form.age === '' ? null : Number(form.age) }
      if (row) await db.update('patients', row.mrn, payload)
      else await db.insert('patients', payload)
      onSaved()
    } catch (e) { setError(e.message); setBusy(false) }
  }

  return (
    <Modal title={row ? `تعديل ${row.name}` : 'مريض جديد'} onClose={onClose}>
      <div className="space-y-3">
        <Field label="الاسم" required><Input value={form.name} onChange={set('name')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="الهاتف" required><Input value={form.phone} onChange={set('phone')} dir="ltr" /></Field>
          <Field label="رقم الهوية/الإقامة"><Input value={form.nationalId || ''} onChange={set('nationalId')} dir="ltr" inputMode="numeric" maxLength={10} /></Field>
          <Field label="السن"><Input type="number" min="0" max="120" value={form.age} onChange={set('age')} dir="ltr" /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="النوع"><Select value={form.gender} onChange={set('gender')}><option>ذكر</option><option>أنثى</option></Select></Field>
          <Field label="جهة التأمين">
            <Select value={form.insurer || 'نقدي'} onChange={set('insurer')}>
              <option>نقدي</option>
              <option>مصر للتأمين</option><option>أليانز</option><option>ميت لايف</option><option>أكسا</option><option>بوبا</option><option>أخرى</option>
            </Select>
          </Field>
        </div>
        <Field label="ملاحظات"><Textarea rows={2} value={form.notes || ''} onChange={set('notes')} /></Field>
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="flex gap-2 pt-1">
          {can('edit','patients') && (<Btn onClick={save} disabled={busy} className="flex-1">حفظ</Btn>)}
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}


