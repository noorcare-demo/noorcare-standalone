import { useEffect, useMemo, useState } from 'react'
import { Save, Percent, Settings2, Coins } from 'lucide-react'
import { db } from '../../lib/api'
import { computeCommissions, normalizeRule, BASES, COMMISSION_TYPES } from '../../lib/commissions'
import { Card, Btn, Empty, Spinner, TableWrap, Th, Td, money, Field, Input, Select } from '../ui'
import { can } from '../../lib/session'

// عمولات الأطباء: القواعد تُدار من هنا (شاشة الإدارة) ويستخدمها التقرير والمرتبات
export default function CommissionsTab() {
  const [rules, setRules] = useState(null)
  const [invoices, setInvoices] = useState([])
  const [visits, setVisits] = useState([])
  const [month, setMonth] = useState('')
  const [saved, setSaved] = useState('')
  const [edit, setEdit] = useState(false)

  const load = () => {
    Promise.all([db.list('commissions'), db.list('invoices'), db.list('visits')])
      .then(([c, inv, vs]) => { setRules(c); setInvoices(inv); setVisits(vs) })
      .catch(() => setRules([]))
  }
  useEffect(() => { load() }, [])

  const months = useMemo(() => [...new Set(invoices.map((i) => i.date.slice(0, 7)))].sort().reverse(), [invoices])
  useEffect(() => { if (!month && months.length) setMonth(months[0]) }, [months, month])

  const calc = useMemo(() => {
    if (!rules || !month) return { rows: [], total: 0 }
    return computeCommissions({ invoices, visits, rules, from: `${month}-01`, to: `${month}-31` })
  }, [rules, invoices, visits, month])

  if (!rules) return <Spinner />

  async function saveRule(rule, patch) {
    const next = { ...normalizeRule(rule), ...patch }
    setRules(rules.map((r) => (r.doctor === rule.doctor ? { ...r, ...next, types: next.types } : r)))
    await db.update('commissions', rule.doctor, { basis: next.basis, types: next.types })
    setSaved(rule.doctor)
    setTimeout(() => setSaved(''), 1500)
  }
  async function saveType(rule, type, patch) {
    const norm = normalizeRule(rule)
    const types = { ...norm.types, [type]: { ...norm.types[type], ...patch } }
    await saveRule(rule, { types })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">عمولات الأطباء</h2>
        <div className="flex gap-2 items-center">
          <select value={month} onChange={(e) => setMonth(e.target.value)} className="rounded-xl border border-primary/15 bg-white px-3 py-2 text-sm" dir="ltr">
            {months.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          {can('edit','commissions') && (<Btn variant={edit ? 'success' : 'ghost'} onClick={() => setEdit(!edit)}><Settings2 size={15} /> {edit ? 'إنهاء تعديل القواعد' : 'إعداد قواعد العمولة'}</Btn>)}
        </div>
      </div>

      <div className="bg-primary/4 border border-primary/10 rounded-2xl px-4 py-3 text-xs text-primary/70 leading-relaxed">
        القواعد يضبطها الأدمن لكل طبيب: <b>أساس الحساب</b> (المحصل فقط / المفوتر / الصافي بعد حصة التأمين)، ولكل نوع —
        كشف نقدي، كشف تأمين، إجراءات — <b>نسبة مئوية</b> أو <b>مبلغ ثابت</b> لكل بند. نفس القواعد تُستخدم في تقرير المحاسبة وفي المرتبات.
      </div>

      <Card className="p-4 flex items-center justify-between">
        <span className="text-sm text-primary/60 font-bold flex items-center gap-2"><Coins size={16} /> إجمالي عمولات {month} المستحقة للأطباء</span>
        <span className="font-display font-bold text-secondary text-xl">{money(calc.total)}</span>
      </Card>

      {edit && (
        <Card className="p-4">
          <h3 className="font-display font-bold text-primary mb-3 flex items-center gap-2"><Settings2 size={16} /> إعدادات العمولة لكل طبيب</h3>
          <div className="space-y-3">
            {rules.map((raw) => {
              const r = normalizeRule(raw)
              return (
                <div key={r.doctor} className="rounded-xl border border-primary/10 p-3">
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="font-bold text-sm text-primary min-w-[160px]">{r.doctor} {saved === r.doctor && <span className="text-emerald-600 text-[10px]">✓ حُفظ</span>}</div>
                    <Field label="أساس الحساب">
                      <Select value={r.basis} onChange={(e) => saveRule(raw, { basis: e.target.value })}>
                        {BASES.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                      </Select>
                    </Field>
                  </div>
                  <div className="grid md:grid-cols-3 gap-3 mt-2">
                    {COMMISSION_TYPES.map((t) => (
                      <div key={t.id} className="rounded-lg bg-primary/3 p-2">
                        <div className="text-[11px] font-bold text-primary/60 mb-1">{t.label}</div>
                        <div className="flex gap-1.5">
                          <Select value={r.types[t.id].mode} onChange={(e) => saveType(raw, t.id, { mode: e.target.value })}>
                            <option value="pct">نسبة %</option>
                            <option value="fixed">مبلغ ثابت</option>
                          </Select>
                          <Input type="number" min="0" value={r.types[t.id].value} dir="ltr"
                            onChange={(e) => setRules(rules.map((x) => (x.doctor === r.doctor ? { ...normalizeRule(x), types: { ...r.types, [t.id]: { ...r.types[t.id], value: Number(e.target.value) || 0 } } } : x)))}
                            onBlur={(e) => saveType(raw, t.id, { value: Number(e.target.value) || 0 })} />
                        </div>
                        <div className="text-[10px] text-primary/40 mt-1">{r.types[t.id].mode === 'fixed' ? 'ر.س لكل بند' : 'من مبلغ البند'}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      )}

      <Card>
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>الطبيب</Th><Th>الأساس</Th><Th>فواتير</Th><Th>كشف نقدي</Th><Th>كشف تأمين</Th><Th>إجراءات</Th><Th>العمولة المستحقة</Th>
          </tr></thead>
          <tbody>
            {calc.rows.map((r) => (
              <tr key={r.doctor} className="border-b border-primary/5 hover:bg-primary/2">
                <Td className="font-bold">{r.doctor}</Td>
                <Td className="text-xs text-primary/60">{BASES.find((b) => b.id === r.basis)?.label}</Td>
                <Td>{r.count}</Td>
                <Td className="text-xs">{money(Math.round(r.cash.amt))} → <b>{money(Math.round(r.cash.due))}</b></Td>
                <Td className="text-xs">{money(Math.round(r.ins.amt))} → <b>{money(Math.round(r.ins.due))}</b></Td>
                <Td className="text-xs">{money(Math.round(r.proc.amt))} → <b>{money(Math.round(r.proc.due))}</b></Td>
                <Td className="font-bold text-secondary">{money(r.due)}</Td>
              </tr>
            ))}
            <tr className="bg-primary/4 font-display font-bold"><Td colSpan={6}>الإجمالي</Td><Td>{money(calc.total)}</Td></tr>
          </tbody>
        </TableWrap>
        {calc.rows.length === 0 && <Empty text="لا توجد قواعد عمولة بعد" />}
      </Card>
      <div className="text-[11px] text-primary/40 flex items-center gap-1.5"><Percent size={13} /> كل تعديل يُحفظ فوراً ويعيد حساب العمولة والتقارير بنفس القواعد.</div>
    </div>
  )
}
