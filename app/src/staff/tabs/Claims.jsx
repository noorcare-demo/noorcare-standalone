import { useState } from 'react'
import { db } from '../../lib/api'
import { Card, Btn, Badge, Empty, Spinner, useAsync, TableWrap, Th, Td, Modal, Field, Input, Select, money } from '../ui'
import { ShieldCheck, Plus } from 'lucide-react'

const KINDS = ['موافقة مسبقة', 'مطالبة']
const PRE_STATUS = ['قيد المراجعة', 'معتمدة', 'مرفوضة']
const CLAIM_STATUS = ['مقدمة', 'مسددة', 'مرفوضة']

export default function ClaimsTab() {
  const [kind, setKind] = useState('موافقة مسبقة')
  const [tick, setTick] = useState(0)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ patientName: '', insurer: 'التعاونية', service: '', amount: '', note: '' })
  const { loading, data, error } = useAsync(
    () => Promise.all([db.list('claims'), db.list('insurers')]),
    [tick],
  )
  if (loading) return <Spinner />
  if (error) return <Empty text={error.message} />
  const [claims, insurers] = data
  const rows = claims.filter((c) => c.kind === kind).sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const pending = claims.filter((c) => c.kind === 'موافقة مسبقة' && c.status === 'قيد المراجعة').length

  async function setStatus(c, status) {
    await db.update('claims', c.claimId, { status })
    setTick((t) => t + 1)
  }
  async function add() {
    await db.insert('claims', {
      ...form, kind, amount: Number(form.amount) || 0,
      status: kind === 'موافقة مسبقة' ? 'قيد المراجعة' : 'مقدمة',
      date: new Date().toISOString().slice(0, 10),
    })
    setAdding(false)
    setForm({ patientName: '', insurer: 'التعاونية', service: '', amount: '', note: '' })
    setTick((t) => t + 1)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-primary text-lg flex items-center gap-2">
          <ShieldCheck size={20} /> التأمين والمطالبات
          {pending > 0 && <span className="text-xs bg-amber-100 text-amber-800 rounded-full px-2 py-0.5">{pending} بانتظار الاعتماد</span>}
        </h2>
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl overflow-hidden border border-primary/15">
            {KINDS.map((k) => (
              <button key={k} onClick={() => setKind(k)}
                className={`px-4 py-2 text-sm font-bold transition ${kind === k ? 'bg-primary text-white' : 'bg-white text-primary/60 hover:bg-primary/5'}`}>
                {k === 'موافقة مسبقة' ? 'الموافقات المسبقة' : 'المطالبات'}
              </button>
            ))}
          </div>
          <Btn size="sm" onClick={() => setAdding(true)}><Plus size={14} /> {kind === 'موافقة مسبقة' ? 'طلب موافقة' : 'مطالبة جديدة'}</Btn>
        </div>
      </div>

      <Card>
        <TableWrap>
          <thead><tr>
            <Th>الرقم</Th><Th>المريض</Th><Th>شركة التأمين</Th><Th>الخدمة</Th><Th>المبلغ</Th><Th>التاريخ</Th><Th>الحالة</Th><Th>إجراء</Th>
          </tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.claimId} className="border-t border-primary/6">
                <Td className="font-mono text-xs">{c.claimId}</Td>
                <Td className="font-bold text-primary">{c.patientName}</Td>
                <Td>{c.insurer}</Td>
                <Td>{c.service}{c.note ? <div className="text-[11px] text-primary/40">{c.note}</div> : null}</Td>
                <Td className="font-bold">{money(c.amount)}</Td>
                <Td>{c.date}</Td>
                <Td><Badge>{c.status}</Badge></Td>
                <Td>
                  <div className="flex gap-1.5">
                    {c.kind === 'موافقة مسبقة' && c.status === 'قيد المراجعة' && (
                      <>
                        <Btn size="sm" variant="success" onClick={() => setStatus(c, 'معتمدة')}>اعتماد</Btn>
                        <Btn size="sm" variant="danger" onClick={() => setStatus(c, 'مرفوضة')}>رفض</Btn>
                      </>
                    )}
                    {c.kind === 'مطالبة' && c.status === 'مقدمة' && (
                      <Btn size="sm" variant="success" onClick={() => setStatus(c, 'مسددة')}>تسجيل سداد</Btn>
                    )}
                  </div>
                </Td>
              </tr>
            ))}
            {rows.length === 0 && <tr><Td className="text-center text-primary/40 py-8" colSpan={8}>لا توجد سجلات</Td></tr>}
          </tbody>
        </TableWrap>
      </Card>

      {adding && (
        <Modal title={kind === 'موافقة مسبقة' ? 'طلب موافقة مسبقة' : 'مطالبة جديدة'} onClose={() => setAdding(false)}>
          <div className="space-y-3">
            <Field label="اسم المريض" required><Input value={form.patientName} onChange={(e) => setForm({ ...form, patientName: e.target.value })} /></Field>
            <Field label="شركة التأمين">
              <Select value={form.insurer} onChange={(e) => setForm({ ...form, insurer: e.target.value })}>
                {insurers.map((i) => <option key={i.code} value={i.name}>{i.name}</option>)}
              </Select>
            </Field>
            <Field label="الخدمة / البيان" required><Input value={form.service} onChange={(e) => setForm({ ...form, service: e.target.value })} placeholder="مثال: رنين مغناطيسي على الركبة" /></Field>
            <Field label="المبلغ التقديري" required><Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
            <Field label="ملاحظات"><Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
            <div className="flex justify-end gap-2 pt-2">
              <Btn variant="ghost" onClick={() => setAdding(false)}>إلغاء</Btn>
              <Btn onClick={add} disabled={!form.patientName || !form.service || !form.amount}>حفظ</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
