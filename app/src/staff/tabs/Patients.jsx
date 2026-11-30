import { useEffect, useState } from 'react'
import { Plus, Pencil, Search, FileText } from 'lucide-react'
import { db } from '../../lib/api'
import { Card, Btn, Badge, Empty, Spinner, Modal, Field, Input, Select, Textarea, TableWrap, Th, Td, money } from '../ui'

const EMPTY_FORM = { name: '', phone: '', nationalId: '', gender: 'ذكر', age: '', insurer: 'نقدي', notes: '' }

export default function PatientsTab({ user }) {
  const [rows, setRows] = useState(null)
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState(null) // null | 'new' | row
  const [card, setCard] = useState(null) // patient row for the medical file

  const load = () => db.list('patients').then((r) => setRows(r.sort((a, b) => a.mrn.localeCompare(b.mrn)))).catch(() => setRows([]))
  useEffect(() => { load() }, [])

  if (!rows) return <Spinner />
  const canEdit = user.role !== 'doctor'
  const filtered = rows.filter((p) => !q || p.name.includes(q) || p.mrn.includes(q) || (p.phone || '').includes(q) || (p.nationalId || '').includes(q))

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">المرضى <span className="text-sm text-primary/50">({rows.length})</span></h2>
        <div className="flex gap-2 items-center">
          <div className="relative">
            <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3 text-primary/40" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالاسم أو الكود أو الهاتف" className="ps-8 w-64" />
          </div>
          {canEdit && <Btn onClick={() => setEdit('new')}><Plus size={15} /> مريض جديد</Btn>}
        </div>
      </div>

      <Card>
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>كود المريض</Th><Th>الاسم</Th><Th>الهاتف</Th><Th>النوع</Th><Th>السن</Th><Th>التأمين</Th><Th></Th>
          </tr></thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.mrn} className="border-b border-primary/5 hover:bg-primary/2">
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
                  <div className="flex gap-1">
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
          <Btn onClick={save} disabled={busy} className="flex-1">حفظ</Btn>
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}

function PatientCard({ patient, onClose }) {
  const [visits, setVisits] = useState(null)
  const [orders, setOrders] = useState(null)
  const [invoices, setInvoices] = useState(null)
  useEffect(() => {
    db.list('visits', { mrn: patient.mrn }).then(setVisits).catch(() => setVisits([]))
    db.list('orders', { mrn: patient.mrn }).then(setOrders).catch(() => setOrders([]))
    db.list('invoices', { mrn: patient.mrn }).then(setInvoices).catch(() => setInvoices([]))
  }, [patient.mrn])
  const invTotal = (invoices || []).reduce((s, i) => s + i.total, 0)
  const invPaid = (invoices || []).filter((i) => i.status === 'مدفوعة').reduce((s, i) => s + i.total, 0)

  return (
    <Modal title={`ملف المريض — ${patient.name}`} onClose={onClose} wide>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5 text-sm">
        <Info label="كود المريض" value={patient.mrn} mono />
        <Info label="الهاتف" value={patient.phone} mono />
        <Info label="النوع / السن" value={`${patient.gender || '—'} · ${patient.age ?? '—'}`} />
        <Info label="التأمين" value={patient.insurer || 'نقدي'} />
        <Info label="رقم الهوية/الإقامة" value={patient.nationalId || '—'} mono />
      </div>
      {patient.notes && <p className="text-xs text-primary/60 mb-4 bg-primary/4 rounded-xl p-3">{patient.notes}</p>}
      {invoices && invoices.length > 0 && (
        <div className="grid grid-cols-3 gap-3 mb-5 text-center">
          <div className="bg-primary/4 rounded-xl p-2.5"><div className="text-[10px] text-primary/50 font-bold">إجمالي الفواتير</div><div className="font-display font-bold text-primary">{money(invTotal)}</div></div>
          <div className="bg-emerald-50 rounded-xl p-2.5"><div className="text-[10px] text-emerald-700/70 font-bold">المحصل</div><div className="font-display font-bold text-emerald-700">{money(invPaid)}</div></div>
          <div className="bg-red-50 rounded-xl p-2.5"><div className="text-[10px] text-red-600/70 font-bold">المتبقي</div><div className="font-display font-bold text-red-600">{money(invTotal - invPaid)}</div></div>
        </div>
      )}
      <h4 className="font-display font-bold text-primary text-sm mb-2">الزيارات الطبية</h4>
      {!visits ? <Spinner /> : visits.length === 0 ? <Empty text="لا توجد زيارات مسجلة" /> : (
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>الزيارة</Th><Th>التاريخ</Th><Th>الطبيب</Th><Th>التخصص</Th><Th>التشخيص</Th><Th>المبلغ</Th><Th>الدفع</Th>
          </tr></thead>
          <tbody>
            {visits.sort((a, b) => b.date.localeCompare(a.date)).map((v) => (
              <tr key={v.visitId} className="border-b border-primary/5">
                <Td className="font-mono text-xs">{v.visitId}</Td>
                <Td>{v.date}</Td>
                <Td>{v.doctor}</Td>
                <Td>{v.specialty}</Td>
                <Td className="max-w-[220px] truncate">{v.diagnosis || '—'}</Td>
                <Td>{money(v.amount)}</Td>
                <Td><Badge>{v.status}</Badge></Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      <h4 className="font-display font-bold text-primary text-sm mt-5 mb-2">الوصفات الطبية</h4>
      {!visits ? <Spinner /> : visits.filter((v) => (v.prescription || '').trim()).length === 0 ? <Empty text="لا توجد وصفات مسجلة" /> : (
        <div className="space-y-2">
          {visits.filter((v) => (v.prescription || '').trim()).sort((a, b) => b.date.localeCompare(a.date)).map((v) => (
            <div key={v.visitId} className="rounded-xl bg-primary/[0.04] border border-primary/10 p-3 text-sm">
              <div className="flex items-center gap-2 flex-wrap text-xs text-primary/50">
                <span className="font-bold text-primary/70">{v.date}</span>
                <span>{v.doctor}</span>
                <span className="font-mono" dir="ltr">{v.visitId}</span>
              </div>
              <div className="mt-1 text-primary/85 leading-relaxed whitespace-pre-line">{v.prescription}</div>
            </div>
          ))}
        </div>
      )}
      <h4 className="font-display font-bold text-primary text-sm mt-5 mb-2">التحاليل والأشعة</h4>
      {!orders ? <Spinner /> : orders.length === 0 ? <Empty text="لا توجد طلبات معمل أو أشعة" /> : (
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>الطلب</Th><Th>النوع</Th><Th>الفحص</Th><Th>العضو</Th><Th>الحالة</Th><Th>النتيجة</Th>
          </tr></thead>
          <tbody>
            {orders.sort((a, b) => a.orderNo.localeCompare(b.orderNo)).map((o) => (
              <tr key={o.orderNo} className="border-b border-primary/5">
                <Td className="font-mono text-xs">{o.orderNo}</Td>
                <Td>{o.type}</Td>
                <Td className="font-semibold">{o.test}</Td>
                <Td>{o.bodyPart || '—'}</Td>
                <Td><Badge>{o.status}</Badge></Td>
                <Td className="max-w-[200px] truncate">{o.result || '—'}</Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      <h4 className="font-display font-bold text-primary text-sm mt-5 mb-2">الفواتير</h4>
      {!invoices ? <Spinner /> : invoices.length === 0 ? <Empty text="لا توجد فواتير" /> : (
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>الفاتورة</Th><Th>التاريخ</Th><Th>الزيارة</Th><Th>النوع</Th><Th>الإجمالي</Th><Th>الحالة</Th>
          </tr></thead>
          <tbody>
            {invoices.sort((a, b) => a.id.localeCompare(b.id)).map((i) => (
              <tr key={i.id} className="border-b border-primary/5">
                <Td className="font-mono text-xs">{i.id}</Td>
                <Td>{i.date}</Td>
                <Td className="font-mono text-xs">{i.visitId}</Td>
                <Td>{i.kind}{i.insurer ? ` — ${i.insurer}` : ''}</Td>
                <Td className="font-bold">{money(i.total)}</Td>
                <Td><Badge>{i.status}</Badge></Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </Modal>
  )
}

function Info({ label, value, mono }) {
  return (
    <div className="bg-primary/4 rounded-xl p-2.5">
      <div className="text-[10px] text-primary/50 font-bold mb-0.5">{label}</div>
      <div className={`font-bold text-primary ${mono ? 'font-mono text-xs' : ''}`} dir={mono ? 'ltr' : undefined}>{value}</div>
    </div>
  )
}
