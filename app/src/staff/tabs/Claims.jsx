import { useState } from 'react'
import { db } from '../../lib/api'
import PatientCard from '../PatientCard'
import ListToolbar, { applyFilters } from '../ListToolbar'
import { Card, Btn, Badge, Empty, Spinner, useAsync, TableWrap, Th, Td, Modal, Field, Input, Select, money } from '../ui'
import { ShieldCheck, Plus, ScanSearch, Send } from 'lucide-react'
import { can } from '../../lib/session'

const KINDS = ['موافقة مسبقة', 'مطالبة']
const PRE_STATUS = ['قيد المراجعة', 'معتمدة', 'مرفوضة']
const CLAIM_STATUS = ['مقدمة', 'مسددة', 'مرفوضة']

export default function ClaimsTab() {
  const [kind, setKind] = useState('موافقة مسبقة')
  const [tick, setTick] = useState(0)
  const [adding, setAdding] = useState(false)
  const [eligOpen, setEligOpen] = useState(false)
  const [eligForm, setEligForm] = useState({ mrn: '', insurer: 'التعاونية' })
  const [cardPatient, setCardPatient] = useState(null)
  const [q, setQ] = useState('')
  const patientsRef = { current: null }

  async function openPatient(c) {
    try {
      if (!patientsRef.current) patientsRef.current = await db.list('patients')
      const p = (patientsRef.current || []).find((x) => (c.mrn && x.mrn === c.mrn) || x.name === c.patientName)
      setCardPatient(p || { mrn: c.mrn || '—', name: c.patientName })
    } catch { setCardPatient({ mrn: c.mrn || '—', name: c.patientName }) }
  }
  const [eligResult, setEligResult] = useState(null)
  const [eligBusy, setEligBusy] = useState(false)
  const [deciding, setDeciding] = useState(null)
  const [decAmt, setDecAmt] = useState('')
  const [decNote, setDecNote] = useState('')
  const [form, setForm] = useState({ patientName: '', insurer: 'التعاونية', service: '', amount: '', note: '' })
  const { loading, data, error } = useAsync(
    () => Promise.all([db.list('claims'), db.list('insurers'), db.list('patients')]),
    [tick],
  )
  if (loading) return <Spinner />
  if (error) return <Empty text={error.message} />
  const [claims, insurers, patients] = data
  const rows = applyFilters(claims.filter((c) => c.kind === kind).sort((a, b) => String(b.date).localeCompare(String(a.date))), q, {},
    (c) => `${c.claimId || ''} ${c.patientName || ''} ${c.insurer || ''} ${c.service || ''} ${c.status || ''}`)
  const pending = claims.filter((c) => c.kind === 'موافقة مسبقة' && c.status === 'قيد المراجعة').length
  // دورة التأمين: الذمم المستحقة على الشركات = حصص التأمين في الفواتير المحصلة من المرضى - ما سددته الشركات
  const claimRows = claims.filter((c) => c.kind === 'مطالبة')
  const awaitingDecision = claimRows.filter((c) => c.status === 'مقدمة')
  const awaitingRemit = claimRows.filter((c) => c.status === 'معتمدة' || c.status === 'معتمدة جزئياً')
  const settled = claimRows.filter((c) => c.status === 'مسددة')

  async function submitNphies(c) {
    await db.action('claim-submit-nphies', { id: c.claimId })
    setTick((t) => t + 1)
  }
  async function decide(decision) {
    const payload = { id: deciding.claimId, decision, note: decNote }
    if (decision === 'partial') payload.approvedAmount = Number(decAmt) || 0
    await db.action('claim-insurer-decision', payload)
    setDeciding(null); setDecAmt(''); setDecNote('')
    setTick((t) => t + 1)
  }
  async function remit(c) {
    await db.action('claim-remittance', { id: c.claimId })
    setTick((t) => t + 1)
  }
  async function checkEligibility() {
    setEligBusy(true); setEligResult(null)
    try {
      const res = await db.action('nphies-eligibility', { mrn: eligForm.mrn, insurer: eligForm.insurer })
      setEligResult(res)
    } catch (e) {
      setEligResult({ error: e.message })
    }
    setEligBusy(false)
  }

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
          {can('edit','claims') && <Btn size="sm" variant="secondary" onClick={() => { setEligResult(null); setEligOpen(true) }}><ScanSearch size={14} /> فحص أهلية (نفيس)</Btn>}
          {can('add','claims') && (<Btn size="sm" onClick={() => setAdding(true)}><Plus size={14} /> {kind === 'موافقة مسبقة' ? 'طلب موافقة' : 'مطالبة جديدة'}</Btn>)}
        </div>
      </div>

      {kind === 'مطالبة' && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">مطالبات مقدمة</div><div className="font-display font-bold text-primary text-lg">{awaitingDecision.length}</div><div className="text-[10px] text-primary/40">{money(awaitingDecision.reduce((t, c) => t + Number(c.amount || 0), 0))}</div></Card>
          <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">معتمدة بانتظار التحويل</div><div className="font-display font-bold text-amber-700 text-lg">{awaitingRemit.length}</div><div className="text-[10px] text-primary/40">{money(awaitingRemit.reduce((t, c) => t + Number(c.approvedAmount || 0), 0))}</div></Card>
          <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">مسددة من الشركات</div><div className="font-display font-bold text-emerald-700 text-lg">{settled.length}</div><div className="text-[10px] text-primary/40">{money(settled.reduce((t, c) => t + Number(c.approvedAmount || 0), 0))}</div></Card>
          <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">ذمم قائمة على التأمين</div><div className="font-display font-bold text-sky-700 text-lg">{money(awaitingDecision.reduce((t, c) => t + Number(c.amount || 0), 0) + awaitingRemit.reduce((t, c) => t + Number(c.approvedAmount || 0), 0))}</div><div className="text-[10px] text-primary/40">حساب 1130 — تُسدد بتحويل الشركة</div></Card>
        </div>
      )}
      <div className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 font-bold">
        دورة التأمين كاملة بمحاكاة واضحة: حصة المريض تُحصَّل عند الدفع، وحصة الشركة تتحول لمطالبة (نفيس) ثم قرار الشركة (اعتماد/جزئي/رفض) ثم تسجيل التحويل البنكي الذي يسدد الذمة في حساب 1130 تلقائياً.
      </div>
      <ListToolbar
        page="claims"
        q={q} setQ={setQ} placeholder="ابحث برقم المطالبة أو اسم المريض أو الشركة"
        chips={[{ label: "موافقة مسبقة", active: kind === "موافقة مسبقة", onClick: () => setKind("موافقة مسبقة") }, { label: "مطالبة", active: kind === "مطالبة", onClick: () => setKind("مطالبة") }]}
        exportName={`claims-${kind}`} exportTitle={`${kind}`}
        exportHeaders={['الرقم', 'المريض', 'شركة التأمين', 'الخدمة', 'المبلغ', 'التاريخ', 'الحالة']}
        exportRows={rows.map((c) => [c.claimId, c.patientName, c.insurer, c.service, c.amount, c.date, c.status])}
      />

      <Card>
        <TableWrap>
          <thead><tr>
            <Th>الرقم</Th><Th>المريض</Th><Th>شركة التأمين</Th><Th>الخدمة</Th><Th>المبلغ</Th><Th>التاريخ</Th><Th>الحالة</Th><Th>إجراء</Th>
          </tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.claimId} onClick={() => openPatient(c)} className="border-t border-primary/6 cursor-pointer hover:bg-primary/[0.02]" title="اضغط لفتح ملف المريض">
                <Td className="font-mono text-xs">{c.claimId}</Td>
                <Td className="font-bold text-primary">{c.patientName}</Td>
                <Td>{c.insurer}</Td>
                <Td>{c.service}{c.note ? <div className="text-[11px] text-primary/40">{c.note}</div> : null}</Td>
                <Td className="font-bold">{money(c.amount)}</Td>
                <Td>{c.date}</Td>
                <Td>
                  <Badge>{c.status}</Badge>
                  {c.nphiesRef && (
                    <div className="mt-1">
                      <span className="inline-block text-[10px] font-bold bg-indigo-100 text-indigo-700 rounded-full px-2 py-0.5">نفيس: {c.nphiesStatus}</span>
                      <div className="text-[9px] text-primary/40 mt-0.5" dir="ltr">{c.nphiesRef}</div>
                    </div>
                  )}
                </Td>
                <Td>
                  <div className="flex gap-1.5" onClick={(e) => e.stopPropagation()}>
                    {c.kind === 'موافقة مسبقة' && c.status === 'قيد المراجعة' && (
                      <>
                        {can('approve','claims') && (<Btn size="sm" variant="success" onClick={() => setStatus(c, 'معتمدة')}>اعتماد</Btn>)}
                        {can('approve','claims') && (<Btn size="sm" variant="danger" onClick={() => setStatus(c, 'مرفوضة')}>رفض</Btn>)}
                      </>
                    )}
                    {!c.nphiesRef && can('edit','claims') && (
                      <Btn size="sm" variant="secondary" onClick={() => submitNphies(c)}><Send size={12} /> إرسال لنفيس</Btn>
                    )}
                    {c.kind === 'مطالبة' && c.status === 'مقدمة' && can('approve','claims') && (
                      <Btn size="sm" variant="secondary" onClick={() => { setDeciding(c); setDecAmt(''); setDecNote('') }}>قرار التأمين</Btn>
                    )}
                    {c.kind === 'مطالبة' && (c.status === 'معتمدة' || c.status === 'معتمدة جزئياً') && can('pay','claims') && (
                      <Btn size="sm" variant="success" onClick={() => remit(c)}>تسجيل تحويل {money(Number(c.approvedAmount || 0))}</Btn>
                    )}
                  </div>
                </Td>
              </tr>
            ))}
            {rows.length === 0 && <tr><Td className="text-center text-primary/40 py-8" colSpan={8}>لا توجد سجلات</Td></tr>}
          </tbody>
        </TableWrap>
      </Card>

      {cardPatient && <PatientCard patient={cardPatient} onClose={() => setCardPatient(null)} />}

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
              {can('edit','claims') && (<Btn onClick={add} disabled={!form.patientName || !form.service || !form.amount}>حفظ</Btn>)}
            </div>
          </div>
        </Modal>
      )}
      {eligOpen && (
        <Modal title="فحص الأهلية التأمينية — نفيس (محاكاة)" onClose={() => setEligOpen(false)}>
          <div className="space-y-3">
            <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 font-bold">
              استجابة محاكاة على نمط المنصة الوطنية لخدمات التأمين الصحي (نفيس) — لا يوجد اتصال فعلي.
            </div>
            <Field label="المريض" required>
              <Select value={eligForm.mrn} onChange={(e) => setEligForm({ ...eligForm, mrn: e.target.value })}>
                <option value="">— اختر المريض —</option>
                {patients.map((pt) => <option key={pt.mrn} value={pt.mrn}>{pt.name} ({pt.mrn})</option>)}
              </Select>
            </Field>
            <Field label="شركة التأمين">
              <Select value={eligForm.insurer} onChange={(e) => setEligForm({ ...eligForm, insurer: e.target.value })}>
                {insurers.map((i) => <option key={i.code} value={i.name}>{i.name}</option>)}
              </Select>
            </Field>
            {eligResult && !eligResult.error && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 space-y-1.5 text-sm">
                <div className="flex justify-between font-bold text-emerald-800"><span>الحالة</span><span>{eligResult.status} ✓</span></div>
                <div className="flex justify-between"><span>رقم العضوية</span><span dir="ltr">{eligResult.memberId}</span></div>
                <div className="flex justify-between"><span>شركة التأمين</span><span>{eligResult.insurer}</span></div>
                <div className="flex justify-between"><span>نسبة التغطية</span><span>{eligResult.coveragePct}%</span></div>
                <div className="flex justify-between"><span>فئة الشبكة</span><span>{eligResult.networkClass}</span></div>
                <div className="flex justify-between"><span>التحمّل</span><span>{eligResult.copay}</span></div>
                <div className="flex justify-between text-xs text-emerald-700/70 pt-1 border-t border-emerald-200"><span>رقم المرجع</span><span dir="ltr">{eligResult.ref}</span></div>
                <div className="text-[10px] text-amber-600 font-bold">استجابة محاكاة</div>
              </div>
            )}
            {eligResult && eligResult.error && <div className="text-sm text-red-600 font-bold">{eligResult.error}</div>}
            <div className="flex justify-end gap-2 pt-1">
              <Btn variant="ghost" onClick={() => setEligOpen(false)}>إغلاق</Btn>
              {can('add','claims') && (<Btn onClick={checkEligibility} disabled={!eligForm.mrn || eligBusy}>{eligBusy ? 'جارٍ الفحص…' : 'إرسال طلب الفحص'}</Btn>)}
            </div>
          </div>
        </Modal>
      )}
      {deciding && (
        <Modal title={`رد شركة التأمين — ${deciding.claimId} (محاكاة)`} onClose={() => setDeciding(null)}>
          <div className="space-y-3 text-sm">
            <div className="bg-primary/4 rounded-xl p-3">
              <b>{deciding.patientName}</b> · {deciding.insurer} · قيمة المطالبة: <b>{money(Number(deciding.amount || 0))}</b>
              <div className="text-xs text-primary/50 mt-0.5">{deciding.service}</div>
            </div>
            <Field label="ملاحظة الشركة (اختياري)"><Input value={decNote} onChange={(e) => setDecNote(e.target.value)} placeholder="مثال: استبعاد بند غير مغطى" /></Field>
            <div className="grid grid-cols-3 gap-2">
              {can('approve','claims') && (<Btn variant="success" onClick={() => decide('approved')}>اعتماد كامل</Btn>)}
              {can('approve','claims') && (<Btn variant="danger" onClick={() => decide('rejected')}>رفض</Btn>)}
              <div className="flex gap-1">
                <Input type="number" value={decAmt} onChange={(e) => setDecAmt(e.target.value)} placeholder="مبلغ" />
                <Btn variant="secondary" onClick={() => decide('partial')} disabled={!(Number(decAmt) > 0 && Number(decAmt) < Number(deciding.amount))}>جزئي</Btn>
              </div>
            </div>
            <div className="text-[10px] text-amber-600 font-bold">قرار محاكى — لا يوجد اتصال فعلي بشركة التأمين أو نفيس</div>
          </div>
        </Modal>
      )}
    </div>
  )
}
