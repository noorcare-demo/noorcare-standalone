import { useEffect, useMemo, useState } from 'react'
import { Plus, BookOpen, Landmark, Wallet2, Scale, FileText, Loader2 } from 'lucide-react'
import { db } from '../../lib/api'
import { Card, Btn, Empty, Spinner, Modal, Field, Input, Select, TableWrap, Th, Td, money } from '../ui'

const REF_LABEL = { invoice: 'فاتورة', payment: 'تحصيل', payroll: 'مرتبات', expense: 'مصروف', dispense: 'صيدلية', opening: 'قيد افتتاحي', 'po-bill': 'فاتورة مورد', 'bill-pay': 'سداد مورد' }
const SUBTABS = [
  { id: 'journal', label: 'قيود اليومية', icon: BookOpen },
  { id: 'accounts', label: 'شجرة الحسابات', icon: Landmark },
  { id: 'expenses', label: 'المصروفات', icon: Wallet2 },
  { id: 'reports', label: 'التقارير المالية', icon: Scale },
]

export default function AccountingTab() {
  const [journal, setJournal] = useState(null)
  const [accounts, setAccounts] = useState([])
  const [expenses, setExpenses] = useState([])
  const [sub, setSub] = useState('journal')
  const [view, setView] = useState(null)
  const [showExp, setShowExp] = useState(false)

  const load = () => {
    Promise.all([db.list('journal'), db.list('accounts'), db.list('expenses')])
      .then(([j, a, e]) => {
        setJournal(j.sort((x, y) => x.id.localeCompare(y.id)))
        setAccounts(a.sort((x, y) => x.code.localeCompare(y.code)))
        setExpenses(e.sort((x, y) => String(y.date).localeCompare(String(x.date))))
      })
      .catch(() => setJournal([]))
  }
  useEffect(() => { load() }, [])

  const balances = useMemo(() => {
    const m = {}
    for (const a of accounts) m[a.code] = { debit: 0, credit: 0 }
    for (const j of journal || []) {
      for (const l of j.lines || []) {
        if (!m[l.account]) m[l.account] = { debit: 0, credit: 0 }
        m[l.account].debit += Number(l.debit) || 0
        m[l.account].credit += Number(l.credit) || 0
      }
    }
    return m
  }, [journal, accounts])

  const signed = (code) => (balances[code] || { debit: 0, credit: 0 })
  const balanceOf = (a) => {
    const b = signed(a.code)
    return a.type === 'إيرادات' || a.type === 'التزامات' || a.type === 'حقوق ملكية' ? b.credit - b.debit : b.debit - b.credit
  }

  if (!journal) return <Spinner />

  const cash = signed('1110').debit - signed('1110').credit
  const ar = signed('1130').debit - signed('1130').credit
  const vatDue = signed('2110').credit - signed('2110').debit
  const revenue = accounts.filter((a) => a.type === 'إيرادات').reduce((s, a) => s + balanceOf(a), 0)
  const expenseTotal = accounts.filter((a) => a.type === 'مصروفات').reduce((s, a) => s + balanceOf(a), 0)
  const net = revenue - expenseTotal

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">المحاسبة</h2>
        <div className="flex gap-1.5 flex-wrap">
          {SUBTABS.map((t) => {
            const Icon = t.icon
            return (
              <button key={t.id} onClick={() => setSub(t.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${sub === t.id ? 'bg-primary text-white' : 'bg-primary/6 text-primary/70 hover:bg-primary/12'}`}>
                <Icon size={13} /> {t.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="الصندوق (نقدية)" value={cash} tone="text-primary" />
        <Stat label="ذمم مستحقة على المرضى" value={ar} tone="text-amber-700" />
        <Stat label="ضريبة ق.م مستحقة" value={vatDue} tone="text-violet-700" />
        <Stat label="صافي الدخل" value={net} tone={net >= 0 ? 'text-emerald-700' : 'text-red-600'} />
      </div>

      {sub === 'journal' && (
        <Card>
          <TableWrap>
            <thead><tr className="border-b border-primary/10 bg-primary/3">
              <Th>القيد</Th><Th>التاريخ</Th><Th>البيان</Th><Th>المرجع</Th><Th>مدين</Th><Th>دائن</Th>
            </tr></thead>
            <tbody>
              {[...journal].reverse().map((j) => {
                const d = (j.lines || []).reduce((s, l) => s + (Number(l.debit) || 0), 0)
                const c = (j.lines || []).reduce((s, l) => s + (Number(l.credit) || 0), 0)
                return (
                  <tr key={j.id} className="border-b border-primary/5 hover:bg-primary/2 cursor-pointer" onClick={() => setView(j)}>
                    <Td className="font-mono text-xs">{j.id}</Td>
                    <Td>{j.date}</Td>
                    <Td className="font-semibold max-w-[280px] truncate">{j.memo}</Td>
                    <Td>
                      {j.refId && (
                        <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-bold bg-primary/8 text-primary">
                          {REF_LABEL[j.refType] || j.refType} {j.refId}
                        </span>
                      )}
                    </Td>
                    <Td className="font-bold">{money(d)}</Td>
                    <Td className="font-bold">{money(c)}</Td>
                  </tr>
                )
              })}
            </tbody>
          </TableWrap>
          {journal.length === 0 && <Empty text="لا توجد قيود بعد — تُسجَّل تلقائياً مع كل فاتورة أو تحصيل أو مرتبات أو مصروف" />}
        </Card>
      )}

      {sub === 'accounts' && (
        <Card>
          <TableWrap>
            <thead><tr className="border-b border-primary/10 bg-primary/3">
              <Th>الكود</Th><Th>الحساب</Th><Th>النوع</Th><Th>إجمالي مدين</Th><Th>إجمالي دائن</Th><Th>الرصيد</Th>
            </tr></thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.code} className="border-b border-primary/5 hover:bg-primary/2">
                  <Td className="font-mono text-xs">{a.code}</Td>
                  <Td className="font-bold">{a.name}</Td>
                  <Td className="text-primary/60">{a.type}</Td>
                  <Td>{money(signed(a.code).debit)}</Td>
                  <Td>{money(signed(a.code).credit)}</Td>
                  <Td className={`font-bold ${balanceOf(a) >= 0 ? 'text-primary' : 'text-red-600'}`}>{money(balanceOf(a))}</Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </Card>
      )}

      {sub === 'expenses' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <Btn onClick={() => setShowExp(true)}><Plus size={15} /> مصروف جديد</Btn>
          </div>
          <Card>
            <TableWrap>
              <thead><tr className="border-b border-primary/10 bg-primary/3">
                <Th>الكود</Th><Th>التاريخ</Th><Th>البيان</Th><Th>التصنيف</Th><Th>المبلغ</Th>
              </tr></thead>
              <tbody>
                {expenses.map((e) => (
                  <tr key={e.id} className="border-b border-primary/5 hover:bg-primary/2">
                    <Td className="font-mono text-xs">{e.id}</Td>
                    <Td>{e.date}</Td>
                    <Td className="font-semibold">{e.title}</Td>
                    <Td>{e.category}</Td>
                    <Td className="font-bold">{money(e.amount)}</Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            {expenses.length === 0 && <Empty text="لا توجد مصروفات مسجلة" />}
          </Card>
        </div>
      )}

      {sub === 'reports' && (
        <div className="grid lg:grid-cols-2 gap-4">
          <Card className="p-4">
            <h3 className="font-display font-bold text-primary mb-3 flex items-center gap-2"><Scale size={16} /> ميزان المراجعة</h3>
            <TableWrap>
              <thead><tr className="border-b border-primary/10 bg-primary/3">
                <Th>الحساب</Th><Th>مدين</Th><Th>دائن</Th>
              </tr></thead>
              <tbody>
                {accounts.map((a) => {
                  const b = signed(a.code)
                  const bal = b.debit - b.credit
                  return (
                    <tr key={a.code} className="border-b border-primary/5">
                      <Td className="font-semibold">{a.code} — {a.name}</Td>
                      <Td className="font-bold">{bal > 0 ? money(bal) : '—'}</Td>
                      <Td className="font-bold">{bal < 0 ? money(-bal) : '—'}</Td>
                    </tr>
                  )
                })}
                {(() => {
                  const td = accounts.reduce((s, a) => s + Math.max(0, signed(a.code).debit - signed(a.code).credit), 0)
                  const tc = accounts.reduce((s, a) => s + Math.max(0, signed(a.code).credit - signed(a.code).debit), 0)
                  return (
                    <tr className="bg-primary/4 font-display font-bold">
                      <Td>الإجمالي</Td><Td className="text-primary">{money(td)}</Td><Td className="text-primary">{money(tc)}</Td>
                    </tr>
                  )
                })()}
              </tbody>
            </TableWrap>
          </Card>
          <Card className="p-4">
            <h3 className="font-display font-bold text-primary mb-3 flex items-center gap-2"><FileText size={16} /> قائمة الدخل</h3>
            <div className="space-y-1.5 text-sm">
              <div className="text-xs font-bold text-primary/50 mb-1">الإيرادات (حسب القسم)</div>
              {accounts.filter((a) => a.type === 'إيرادات').map((a) => (
                <div key={a.code} className="flex justify-between border-b border-primary/5 py-1">
                  <span>{a.name}</span><b>{money(balanceOf(a))}</b>
                </div>
              ))}
              <div className="flex justify-between py-1 font-bold text-primary border-b-2 border-primary/15">
                <span>إجمالي الإيرادات</span><span>{money(revenue)}</span>
              </div>
              <div className="text-xs font-bold text-primary/50 mt-3 mb-1">المصروفات</div>
              {accounts.filter((a) => a.type === 'مصروفات').map((a) => (
                <div key={a.code} className="flex justify-between border-b border-primary/5 py-1">
                  <span>{a.name}</span><b>{money(balanceOf(a))}</b>
                </div>
              ))}
              <div className="flex justify-between py-1 font-bold text-primary border-b-2 border-primary/15">
                <span>إجمالي المصروفات</span><span>{money(expenseTotal)}</span>
              </div>
              <div className={`flex justify-between pt-2 font-display font-bold text-base ${net >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                <span>صافي {net >= 0 ? 'ربح' : 'خسارة'} الفترة</span><span>{money(Math.abs(net))}</span>
              </div>
            </div>
          </Card>
        </div>
      )}

      {view && <JournalView je={view} accounts={accounts} onClose={() => setView(null)} />}
      {showExp && <ExpenseForm onClose={() => setShowExp(false)} onSaved={() => { setShowExp(false); load() }} />}
    </div>
  )
}

function Stat({ label, value, tone }) {
  return (
    <Card className="p-3 text-center">
      <div className="text-[11px] text-primary/50 font-bold">{label}</div>
      <div className={`font-display font-bold text-lg ${tone}`}>{money(value)}</div>
    </Card>
  )
}

function JournalView({ je, accounts, onClose }) {
  const nameOf = (code) => (accounts.find((a) => a.code === code) || {}).name || code
  return (
    <Modal title={`قيد ${je.id} — ${je.date}`} onClose={onClose}>
      <div className="space-y-3 text-sm">
        <div className="bg-primary/4 rounded-xl p-3">
          <b>{je.memo}</b>
          {je.refId && <div className="text-xs text-primary/60 mt-0.5">المرجع: {REF_LABEL[je.refType] || je.refType} {je.refId}</div>}
        </div>
        <table className="w-full">
          <thead><tr className="text-[11px] text-primary/50 border-b border-primary/10">
            <th className="text-start py-1.5">الحساب</th><th className="text-start">مدين</th><th className="text-start">دائن</th>
          </tr></thead>
          <tbody>
            {(je.lines || []).map((l, i) => (
              <tr key={i} className="border-b border-primary/5">
                <Td><span className="font-mono text-xs text-primary/50">{l.account}</span> {nameOf(l.account)}{l.label ? <span className="text-xs text-primary/50"> — {l.label}</span> : ''}</Td>
                <Td className="font-bold">{l.debit ? money(l.debit) : ''}</Td>
                <Td className="font-bold">{l.credit ? money(l.credit) : ''}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  )
}

function ExpenseForm({ onClose, onSaved }) {
  const [form, setForm] = useState({ title: '', category: 'مستهلكات طبية', amount: '', date: new Date().toISOString().slice(0, 10), notes: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function save() {
    setError('')
    if (!form.title.trim() || !(Number(form.amount) > 0)) { setError('البيان والمبلغ مطلوبان'); return }
    setBusy(true)
    try {
      await db.insert('expenses', { ...form, amount: Number(form.amount) })
      onSaved()
    } catch (e) { setError(e.message); setBusy(false) }
  }

  return (
    <Modal title="مصروف جديد" onClose={onClose}>
      <div className="space-y-3">
        <Field label="البيان" required><Input value={form.title} onChange={set('title')} placeholder="مثال: مستهلكات طبية" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="التصنيف">
            <Select value={form.category} onChange={set('category')}>
              <option>إيجار</option><option>مرافق</option><option>مستهلكات طبية</option>
              <option>صيانة</option><option>تسويق</option><option>أخرى</option>
            </Select>
          </Field>
          <Field label="المبلغ" required><Input type="number" min="1" value={form.amount} onChange={set('amount')} dir="ltr" /></Field>
        </div>
        <Field label="التاريخ"><Input type="date" value={form.date} onChange={set('date')} dir="ltr" /></Field>
        <Field label="ملاحظات"><Input value={form.notes} onChange={set('notes')} /></Field>
        <p className="text-[11px] text-primary/45 leading-relaxed">يُسجَّل قيد اليومية تلقائياً: مصروف (مدين) مقابل الصندوق (دائن).</p>
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="flex gap-2 pt-1">
          <Btn onClick={save} disabled={busy} className="flex-1">
            {busy && <Loader2 size={14} className="animate-spin" />} حفظ
          </Btn>
          <Btn variant="ghost" onClick={onClose}>إلغاء</Btn>
        </div>
      </div>
    </Modal>
  )
}
