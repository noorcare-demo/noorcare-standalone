import { useEffect, useMemo, useState } from 'react'
import { Plus, Send, PackageCheck, FileText, CheckCircle2, Truck, Users2 } from 'lucide-react'
import { db } from '../../lib/api'
import ListToolbar, { applyFilters } from '../ListToolbar'
import { Card, Btn, Badge, Empty, Spinner, Modal, Field, Input, Select, Textarea, TableWrap, Th, Td, money } from '../ui'
import { can } from '../../lib/session'
import AllocateModal from '../AllocateModal'

const PO_BADGE_NOTE = { 'مسودة': 'bg-slate-100 text-slate-600', 'مرسل': 'bg-sky-50 text-sky-700', 'مستلم جزئياً': 'bg-amber-50 text-amber-700', 'مستلم': 'bg-emerald-50 text-emerald-700', 'ملغي': 'bg-red-50 text-red-600' }

export function PoBadge({ children }) {
  return <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${PO_BADGE_NOTE[children] || 'bg-slate-100 text-slate-600'}`}>{children}</span>
}

export default function PurchasesTab() {
  const [view, setView] = useState('orders')
  const [q, setQ] = useState('')
  const [f, setF] = useState({})
  const [orders, setOrders] = useState(null)
  const [suppliers, setSuppliers] = useState([])
  const [pharmacy, setPharmacy] = useState([])
  const [showNew, setShowNew] = useState(false)
  const [showSup, setShowSup] = useState(false)
  const [receive, setReceive] = useState(null)
  const [error, setError] = useState('')
  const [paying, setPaying] = useState(null)
  const [showAlloc, setShowAlloc] = useState(false)
  const [payForm, setPayForm] = useState({ amount: '', method: 'نقدي', date: new Date().toISOString().slice(0, 10), ref: '' })
  const [payErr, setPayErr] = useState('')
  const [payBusy, setPayBusy] = useState(false)

  const load = () => {
    Promise.all([db.list('purchases'), db.list('suppliers'), db.list('pharmacy')])
      .then(([po, sup, ph]) => {
        setOrders(po.sort((a, b) => b.poId.localeCompare(a.poId)))
        setSuppliers(sup.sort((a, b) => a.supId.localeCompare(b.supId)))
        setPharmacy(ph.sort((a, b) => a.sku.localeCompare(b.sku)))
      })
      .catch(() => setOrders([]))
  }
  useEffect(() => { load() }, [])

  // المستحق للموردين = الفواتير المفتوحة + المتبقي على الفواتير المدفوعة جزئياً
  const openBills = useMemo(() => (orders || []).reduce((s, p) => {
    if (p.billStatus === 'مفوتر') return s + (Number(p.billTotal) || 0)
    if (p.billStatus === 'مدفوع جزئياً') {
      const due = p.dueAmount != null ? Number(p.dueAmount) : (Number(p.billTotal) || 0) - (Number(p.paidAmount) || 0)
      return s + Math.max(0, due)
    }
    return s
  }, 0), [orders])
  const monthSpend = useMemo(() => (orders || []).filter((p) => p.billTotal).reduce((s, p) => s + p.billTotal, 0), [orders])

  if (!orders) return <Spinner />

  async function act(name, poId, extra) {
    setError('')
    try { await db.action(name, { poId, ...extra }); load() }
    catch (e) { setError(e.message) }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">المشتريات <span className="text-sm text-primary/50">({orders.length} أمر شراء)</span></h2>
        <div className="flex gap-2 items-center flex-wrap">
          <div className="flex gap-1.5">
            <button onClick={() => setView('orders')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${view === 'orders' ? 'bg-primary text-white' : 'bg-primary/6 text-primary/70 hover:bg-primary/12'}`}><Truck size={13} /> أوامر الشراء</button>
            <button onClick={() => setView('suppliers')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${view === 'suppliers' ? 'bg-primary text-white' : 'bg-primary/6 text-primary/70 hover:bg-primary/12'}`}><Users2 size={13} /> الموردون ({suppliers.length})</button>
          </div>
          {can('pay','purchases') && <Btn variant="success" onClick={() => setShowAlloc(true)}>سداد على الحساب</Btn>}
          {view === 'orders'
            ? can('add','purchases') && <Btn onClick={() => setShowNew(true)} disabled={!suppliers.length}><Plus size={15} /> أمر شراء جديد</Btn>
            : can('add','suppliers') && <Btn onClick={() => setShowSup(true)}><Plus size={15} /> مورد جديد</Btn>}
        </div>
      </div>

      <ListToolbar
        page="purchases"
        q={q} setQ={setQ} placeholder={view === 'orders' ? 'ابحث برقم الأمر أو المورد' : 'ابحث باسم المورد أو الهاتف'}
        filters={view === 'orders' ? [{ key: 'billStatus', options: ['مفوتر', 'غير مفوتر', 'مدفوع جزئياً', 'مدفوع'] }] : []}
        value={f} onChange={(k, v) => (k ? setF({ ...f, [k]: v }) : setF({}))}
        exportName={`${view}-${new Date().toISOString().slice(0, 10)}`}
        exportTitle={view === 'orders' ? 'أوامر الشراء' : 'الموردون'}
        exportHeaders={view === 'orders' ? ['الأمر', 'التاريخ', 'المورد', 'القيمة', 'الحالة', 'فاتورة المورد'] : ['المورد', 'الهاتف', 'البريد', 'ملاحظات']}
        exportRows={view === 'orders'
          ? applyFilters(orders || [], q, f, (po) => `${po.poId || ''} ${po.supplierName || ''} ${po.supplier || ''}`).map((po) => [po.poId, po.date, po.supplierName || po.supplier || '', po.total || po.billTotal || '', po.status || '', po.billStatus || ''])
          : applyFilters(suppliers || [], q, {}, (s) => `${s.name || ''} ${s.phone || ''} ${s.email || ''}`).map((s) => [s.name, s.phone || '', s.email || '', s.notes || ''])}
      />

      <div className="grid grid-cols-2 gap-3 max-w-md">
        <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">مستحق للموردين (فواتير مفتوحة)</div><div className="font-display font-bold text-amber-700 text-lg">{money(openBills)}</div></Card>
        <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">إجمالي مشتريات مفوترة</div><div className="font-display font-bold text-primary text-lg">{money(monthSpend)}</div></Card>
      </div>

      {error && <div className="bg-red-50 border border-red-200 rounded-2xl px-4 py-3 text-sm text-red-700 font-semibold">{error}</div>}

      {showAlloc && <AllocateModal kind="supplier" onClose={() => setShowAlloc(false)} onDone={load} />}

      {paying && (
        <Modal title={`سداد فاتورة مورد — ${paying.billId || paying.poId}`} onClose={() => setPaying(null)} wide>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="rounded-xl bg-primary/4 p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-primary/60">المورد</span><b>{paying.supName}</b></div>
                <div className="flex justify-between"><span className="text-primary/60">إجمالي الفاتورة</span><b>{money(paying.billTotal || 0)}</b></div>
                <div className="flex justify-between"><span className="text-primary/60">المدفوع</span><b className="text-emerald-700">{money(paying.paidAmount || 0)}</b></div>
                <div className="flex justify-between"><span className="text-primary/60">المتبقي</span><b className="text-red-600">{money(Math.max(0, Number(paying.dueAmount != null ? paying.dueAmount : (paying.billTotal || 0) - (paying.paidAmount || 0))))}</b></div>
              </div>
              <Field label="مبلغ الدفعة" required><Input type="number" min="0" step="0.01" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} dir="ltr" /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="طريقة السداد">
                  <Select value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}><option>نقدي</option><option>بنكي</option></Select>
                </Field>
                <Field label="تاريخ الدفعة"><Input type="date" value={payForm.date} onChange={(e) => setPayForm({ ...payForm, date: e.target.value })} dir="ltr" /></Field>
              </div>
              <Field label="مرجع / رقم التحويل"><Input value={payForm.ref} onChange={(e) => setPayForm({ ...payForm, ref: e.target.value })} placeholder="اختياري" /></Field>
              {payErr && <p className="text-xs text-red-600 font-semibold">{payErr}</p>}
              <div className="flex gap-2">
                {can('pay','purchases') && (<Btn className="flex-1" disabled={payBusy} onClick={async () => {
                  setPayErr(''); setPayBusy(true)
                  try {
                    await db.action('bill-pay', { poId: paying.poId, amount: Number(payForm.amount), method: payForm.method, date: payForm.date, ref: payForm.ref })
                    setPaying(null); load()
                  } catch (e) { setPayErr(e.message) } finally { setPayBusy(false) }
                }}>تسجيل الدفعة</Btn>)}
                <Btn variant="ghost" onClick={() => setPaying(null)}>إلغاء</Btn>
              </div>
            </div>
            <div>
              <h4 className="font-display font-bold text-primary text-sm mb-2">الدفعات المسجلة</h4>
              {(paying.payments || []).length === 0 ? <p className="text-xs text-primary/40">لا توجد دفعات بعد</p> : (
                <TableWrap>
                  <thead><tr className="border-b border-primary/10 bg-primary/3"><Th>التاريخ</Th><Th>المبلغ</Th><Th>الطريقة</Th><Th>المرجع</Th></tr></thead>
                  <tbody>
                    {paying.payments.map((p) => (
                      <tr key={p.payId} className="border-b border-primary/5"><Td>{p.date}</Td><Td className="font-bold">{money(p.amount)}</Td><Td>{p.method}</Td><Td className="text-xs">{p.ref || '—'}</Td></tr>
                    ))}
                  </tbody>
                </TableWrap>
              )}
              <p className="text-[11px] text-primary/45 mt-2 leading-relaxed">كل دفعة تُرحّل قيداً مستقلاً: مدين حساب الموردين 2210 / دائن الخزينة أو البنك، ويُحدّث المتبقي على الفاتورة تلقائياً.</p>
            </div>
          </div>
        </Modal>
      )}

      {view === 'orders' ? (
        <Card>
          <TableWrap>
            <thead><tr className="border-b border-primary/10 bg-primary/3">
              <Th>الأمر</Th><Th>التاريخ</Th><Th>المورد</Th><Th>الأصناف</Th><Th>القيمة</Th><Th>الحالة</Th><Th>فاتورة المورد</Th><Th>المدفوع / المتبقي</Th><Th></Th>
            </tr></thead>
            <tbody>
              {applyFilters(orders || [], q, f, (po) => `${po.poId || ''} ${po.supplierName || ''} ${po.supplier || ''}`).map((po) => (
                <tr key={po.poId} className="border-b border-primary/5 hover:bg-primary/2 align-middle">
                  <Td className="font-mono text-xs font-bold">{po.poId}</Td>
                  <Td dir="ltr" className="text-start">{po.date}</Td>
                  <Td className="font-bold">{po.supName}</Td>
                  <Td>{(po.lines || []).length} صنف</Td>
                  <Td className="font-bold">{money(po.billTotal || po.total)}</Td>
                  <Td><PoBadge>{po.status}</PoBadge></Td>
                  <Td>{po.billId ? <span className="text-xs font-bold">{po.billId} — <Badge>{po.billStatus}</Badge></span> : <span className="text-primary/40 text-xs">—</span>}</Td>
                  <Td>
                    {po.billId ? (
                      <div className="text-[11px] font-semibold leading-tight">
                        <div className="text-emerald-700">مدفوع {money(po.paidAmount || 0)}</div>
                        <div className={Number(po.dueAmount || (po.billTotal || 0) - (po.paidAmount || 0)) > 0 ? "text-red-600" : "text-primary/40"}>متبقي {money(Math.max(0, Number(po.dueAmount != null ? po.dueAmount : (po.billTotal || 0) - (po.paidAmount || 0))))}</div>
                        {(po.payments || []).length > 0 && <div className="text-primary/40">{(po.payments || []).length} دفعة</div>}
                      </div>
                    ) : <span className="text-primary/40 text-xs">—</span>}
                  </Td>
                  <Td>
                    <div className="flex gap-1 flex-wrap">
                      {po.status === 'مسودة' && can('edit', 'purchases') && <Btn size="sm" variant="secondary" onClick={() => act('po-send', po.poId)}><Send size={13} /> إرسال</Btn>}
                      {['مرسل', 'مستلم جزئياً'].includes(po.status) && can('edit','purchases') && <Btn size="sm" variant="secondary" onClick={() => setReceive(po)}><PackageCheck size={13} /> استلام</Btn>}
                      {['مستلم جزئياً', 'مستلم'].includes(po.status) && !po.billId && can('add', 'purchases') && <Btn size="sm" onClick={() => act('po-bill', po.poId)}><FileText size={13} /> فاتورة مورد</Btn>}
                      {po.billId && po.billStatus !== 'مدفوع' && can('pay', 'purchases') && (
                        <Btn size="sm" variant="success" onClick={() => {
                          setPayErr('')
                          setPaying(po)
                          const due = Number(po.dueAmount != null ? po.dueAmount : (po.billTotal || 0) - (po.paidAmount || 0))
                          setPayForm({ amount: String(Math.max(0, due)), method: 'نقدي', date: new Date().toISOString().slice(0, 10), ref: '' })
                        }}><CheckCircle2 size={13} /> سداد</Btn>
                      )}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          {orders.length === 0 && <Empty text="لا توجد أوامر شراء بعد" />}
        </Card>
      ) : (
        <Card>
          <TableWrap>
            <thead><tr className="border-b border-primary/10 bg-primary/3">
              <Th>الكود</Th><Th>المورد</Th><Th>الفئة</Th><Th>التليفون</Th><Th>البريد</Th><Th>ملاحظات</Th>
            </tr></thead>
            <tbody>
              {applyFilters(suppliers || [], q, {}, (s) => `${s.name || ''} ${s.phone || ''} ${s.email || ''}`).map((s) => (
                <tr key={s.supId} className="border-b border-primary/5 hover:bg-primary/2">
                  <Td className="font-mono text-xs">{s.supId}</Td>
                  <Td className="font-bold">{s.name}</Td>
                  <Td>{s.category}</Td>
                  <Td dir="ltr" className="text-start">{s.phone}</Td>
                  <Td dir="ltr" className="text-start text-xs">{s.email || '—'}</Td>
                  <Td className="text-xs text-primary/60">{s.notes || '—'}</Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          {suppliers.length === 0 && <Empty text="لا يوجد موردون بعد" />}
        </Card>
      )}

      {showNew && <NewPo suppliers={suppliers} pharmacy={pharmacy} onClose={() => setShowNew(false)} onSaved={() => { setShowNew(false); load() }} />}
      {showSup && <NewSupplier onClose={() => setShowSup(false)} onSaved={() => { setShowSup(false); load() }} />}
      {receive && <ReceiveModal po={receive} onClose={() => setReceive(null)} onSaved={() => { setReceive(null); load() }} />}
    </div>
  )
}

function NewSupplier({ onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', category: 'أدوية', phone: '', email: '', notes: '' })
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  async function save() {
    if (!form.name.trim()) { setError('اسم المورد مطلوب'); return }
    try { await db.insert('suppliers', form); onSaved() } catch (e) { setError(e.message) }
  }
  return (
    <Modal title="مورد جديد" onClose={onClose}>
      <div className="space-y-3">
        <Field label="اسم المورد" required><Input value={form.name} onChange={set('name')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="الفئة"><Input value={form.category} onChange={set('category')} /></Field>
          <Field label="التليفون"><Input value={form.phone} onChange={set('phone')} dir="ltr" /></Field>
        </div>
        <Field label="البريد الإلكتروني"><Input value={form.email} onChange={set('email')} dir="ltr" /></Field>
        <Field label="ملاحظات"><Textarea rows={2} value={form.notes} onChange={set('notes')} /></Field>
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="flex gap-2 pt-1">
          {can('edit','purchases') && (<Btn onClick={save} className="flex-1">حفظ المورد</Btn>)}
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}

function NewPo({ suppliers, pharmacy, onClose, onSaved }) {
  const [supId, setSupId] = useState(suppliers[0]?.supId || '')
  const [lines, setLines] = useState([{ sku: pharmacy[0]?.sku || '', qty: 1, cost: pharmacy[0]?.cost || 0 }])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const total = lines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.cost) || 0), 0)
  const setLine = (i, k, v) => {
    const next = [...lines]
    next[i] = { ...next[i], [k]: v }
    if (k === 'sku') {
      const item = pharmacy.find((p) => p.sku === v)
      if (item) next[i].cost = item.cost || Math.round(item.price * 0.6)
    }
    setLines(next)
  }

  async function save() {
    setError('')
    const sup = suppliers.find((s) => s.supId === supId)
    const clean = lines.filter((l) => l.sku && Number(l.qty) > 0)
    if (!sup) { setError('اختر المورد'); return }
    if (!clean.length) { setError('أضف صنفاً واحداً على الأقل'); return }
    setBusy(true)
    try {
      await db.insert('purchases', {
        supId, supName: sup.name, date: new Date().toISOString().slice(0, 10), status: 'مسودة',
        lines: clean.map((l) => {
          const item = pharmacy.find((p) => p.sku === l.sku)
          return { sku: l.sku, name: item ? item.name : l.sku, qty: Number(l.qty), cost: Number(l.cost) || 0, received: 0 }
        }),
        total,
      })
      onSaved()
    } catch (e) { setError(e.message); setBusy(false) }
  }

  return (
    <Modal title="أمر شراء جديد" onClose={onClose} wide>
      <div className="space-y-3">
        <Field label="المورد" required>
          <select value={supId} onChange={(e) => setSupId(e.target.value)} className="w-full rounded-xl border border-primary/15 bg-white px-3 py-2 text-sm">
            {suppliers.map((s) => <option key={s.supId} value={s.supId}>{s.name}</option>)}
          </select>
        </Field>
        <div className="space-y-2">
          <div className="grid grid-cols-[1fr_90px_110px_36px] gap-2 text-[11px] font-bold text-primary/60 px-1">
            <span>الصنف</span><span>الكمية</span><span>تكلفة الوحدة</span><span></span>
          </div>
          {lines.map((l, i) => (
            <div key={i} className="grid grid-cols-[1fr_90px_110px_36px] gap-2 items-center">
              <select value={l.sku} onChange={(e) => setLine(i, 'sku', e.target.value)} className="rounded-xl border border-primary/15 bg-white px-3 py-2 text-sm">
                {pharmacy.map((p) => <option key={p.sku} value={p.sku}>{p.name} ({p.sku})</option>)}
              </select>
              <Input type="number" min="1" value={l.qty} onChange={(e) => setLine(i, 'qty', e.target.value)} dir="ltr" />
              <Input type="number" min="0" value={l.cost} onChange={(e) => setLine(i, 'cost', e.target.value)} dir="ltr" />
              <button onClick={() => setLines(lines.filter((_, j) => j !== i))} className="text-red-500 hover:bg-red-50 rounded-lg p-1.5 text-lg leading-none">×</button>
            </div>
          ))}
          {can('add','purchases') && (<Btn size="sm" variant="ghost" onClick={() => setLines([...lines, { sku: pharmacy[0]?.sku || '', qty: 1, cost: pharmacy[0]?.cost || 0 }])}><Plus size={13} /> إضافة صنف</Btn>)}
        </div>
        <div className="flex justify-between items-center border-t border-primary/10 pt-2 text-sm">
          <span className="font-bold text-primary/70">إجمالي الأمر</span>
          <span className="font-display font-bold text-primary text-base">{money(total)}</span>
        </div>
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="flex gap-2 pt-1">
          {can('edit','purchases') && (<Btn onClick={save} disabled={busy} className="flex-1">حفظ كمسودة</Btn>)}
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}

function ReceiveModal({ po, onClose, onSaved }) {
  const [qtys, setQtys] = useState(() => Object.fromEntries((po.lines || []).map((l) => [l.sku, l.qty - (l.received || 0)])))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save() {
    setError('')
    setBusy(true)
    try {
      await db.action('po-receive', { poId: po.poId, lines: Object.entries(qtys).map(([sku, qty]) => ({ sku, qty })) })
      onSaved()
    } catch (e) { setError(e.message); setBusy(false) }
  }

  return (
    <Modal title={`استلام بضاعة — ${po.poId}`} onClose={onClose}>
      <div className="space-y-3">
        <p className="text-sm text-primary/70">سجل الكميات المستلمة فعلياً؛ بتتضاف للمخزون فوراً وبتتسجل في حركات المخزون.</p>
        {(po.lines || []).map((l) => {
          const remaining = l.qty - (l.received || 0)
          return (
            <div key={l.sku} className="grid grid-cols-[1fr_100px] gap-3 items-center border-b border-primary/5 pb-2">
              <div>
                <div className="font-bold text-sm">{l.name}</div>
                <div className="text-xs text-primary/50">مطلوب {l.qty} · مستلم سابقاً {l.received || 0} · متبقٍ {remaining}</div>
              </div>
              <Input type="number" min="0" max={remaining} value={qtys[l.sku]} disabled={remaining === 0}
                onChange={(e) => setQtys({ ...qtys, [l.sku]: Math.min(remaining, Math.max(0, Number(e.target.value))) })} dir="ltr" />
            </div>
          )
        })}
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="flex gap-2 pt-1">
          <Btn onClick={save} disabled={busy} className="flex-1">تأكيد الاستلام وإضافة للمخزون</Btn>
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}
