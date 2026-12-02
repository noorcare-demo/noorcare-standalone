import { useEffect, useState } from 'react'
import { db } from '../lib/api'
import PatientPicker from './PatientPicker'
import { Btn, Badge, Modal, Field, Input, Select, TableWrap, Th, Td, money } from './ui'

// تحصيل / سداد على الحساب: مبلغ واحد يتوزع تلقائياً على الفواتير المفتوحة (الأقدم أولاً)
export default function AllocateModal({ kind, onClose, onDone }) {
  const isPatient = kind === 'patient'
  const [suppliers, setSuppliers] = useState([])
  const [who, setWho] = useState('')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('نقدي')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [ref, setRef] = useState('')
  const [plan, setPlan] = useState(null)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (!isPatient) db.list('suppliers').then((r) => setSuppliers(r.sort((a, b) => a.supId.localeCompare(b.supId)))).catch(() => {}) }, [])

  const action = isPatient ? 'invoice-allocate' : 'bill-allocate'
  const payload = (preview) => ({ ...(isPatient ? { mrn: who } : { supId: who }), amount: Number(amount), method, date, ref, preview })

  async function doPreview() {
    setError('')
    if (!who) { setError(isPatient ? 'اختر المريض' : 'اختر المورد'); return }
    if (!(Number(amount) > 0)) { setError('اكتب مبلغاً صحيحاً'); return }
    setBusy(true)
    try { setPlan(await db.action(action, payload(true))) } catch (e) { setError(e.message); setPlan(null) }
    setBusy(false)
  }
  async function confirm() {
    setBusy(true); setError('')
    try { await db.action(action, payload(false)); setDone(true); onDone && onDone() } catch (e) { setError(e.message) }
    setBusy(false)
  }
  const reset = () => { setPlan(null); setDone(false) }

  return (
    <Modal title={isPatient ? 'تحصيل على الحساب (مريض)' : 'سداد على الحساب (مورد)'} onClose={onClose} wide>
      <div className="space-y-3">
        <p className="text-xs text-primary/60">اكتب مبلغاً واحداً وهيتوزع تلقائياً على الفواتير المفتوحة من الأقدم للأحدث. الفاتورة بتتقفل بالكامل، وآخر فاتورة ممكن تتسدد جزئياً. هتشوف التوزيع قبل التأكيد.</p>
        {isPatient
          ? <PatientPicker value={who} onPick={(p) => { setWho(p ? p.mrn : ''); reset() }} />
          : (
            <Field label="المورد">
              <Select value={who} onChange={(e) => { setWho(e.target.value); reset() }}>
                <option value="">— اختر —</option>
                {suppliers.map((s) => <option key={s.supId} value={s.supId}>{s.name}</option>)}
              </Select>
            </Field>
          )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="المبلغ"><Input type="number" min="0" dir="ltr" value={amount} onChange={(e) => { setAmount(e.target.value); reset() }} placeholder="500" /></Field>
          <Field label="طريقة السداد">
            <Select value={method} onChange={(e) => setMethod(e.target.value)}><option>نقدي</option><option>بنكي</option></Select>
          </Field>
          <Field label="التاريخ"><Input type="date" dir="ltr" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          {!isPatient && <Field label="مرجع (اختياري)"><Input value={ref} onChange={(e) => setRef(e.target.value)} /></Field>}
        </div>
        {plan && (
          <div className="rounded-xl border border-primary/15 p-2">
            <div className="text-xs font-bold text-primary mb-1">{done ? 'تم التنفيذ — التوزيع:' : 'معاينة التوزيع (لم يتم التنفيذ بعد)'} · إجمالي المستحق {money(plan.totalDue)}</div>
            <TableWrap>
              <thead><tr className="border-b border-primary/10"><Th>الفاتورة</Th><Th>التاريخ</Th><Th>المستحق</Th><Th>يُسدد الآن</Th><Th>المتبقي بعده</Th><Th>الحالة</Th></tr></thead>
              <tbody>
                {plan.allocations.map((a) => (
                  <tr key={a.id} className="border-b border-primary/5">
                    <Td className="font-mono text-xs">{a.id}</Td><Td>{a.date}</Td><Td>{money(a.remainingBefore)}</Td>
                    <Td className="font-bold text-emerald-700">{money(a.apply)}</Td><Td>{money(a.remainingAfter)}</Td><Td><Badge>{a.statusAfter}</Badge></Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          </div>
        )}
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="flex gap-2 pt-1">
          {done ? <Btn className="flex-1" onClick={onClose}>تم</Btn>
            : plan ? <Btn className="flex-1" disabled={busy} onClick={confirm}>{busy ? 'جارٍ التنفيذ...' : `تأكيد ${isPatient ? 'التحصيل' : 'السداد'} ${money(plan.amount)}`}</Btn>
              : <Btn className="flex-1" disabled={busy} onClick={doPreview}>عرض التوزيع</Btn>}
          {!done && <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>}
        </div>
      </div>
    </Modal>
  )
}
