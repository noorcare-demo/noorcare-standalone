import { useEffect, useMemo, useState } from 'react'
import { Plus, Check, Printer } from 'lucide-react'
import { db } from '../../lib/api'
import { CLINIC } from '../../data/clinic'
import { Card, Btn, Badge, Empty, Spinner, Modal, Field, Select, TableWrap, Th, Td, money } from '../ui'

export default function InvoicesTab() {
  const [rows, setRows] = useState(null)
  const [visits, setVisits] = useState([])
  const [showNew, setShowNew] = useState(false)
  const [view, setView] = useState(null)
  const [filter, setFilter] = useState('الكل')

  const load = () => {
    db.list('invoices').then((r) => setRows(r.sort((a, b) => b.id.localeCompare(a.id)))).catch(() => setRows([]))
    db.list('visits').then(setVisits).catch(() => {})
  }
  useEffect(() => { load() }, [])

  const filtered = useMemo(() => (rows || []).filter((i) => filter === 'الكل' || i.status === filter || i.kind === filter), [rows, filter])

  if (!rows) return <Spinner />
  const uninvoiced = visits.filter((v) => !rows.some((i) => i.visitId === v.visitId))
  const totals = {
    paid: filtered.filter((i) => i.status === 'مدفوعة').reduce((s, i) => s + i.total, 0),
    open: filtered.filter((i) => i.status !== 'مدفوعة').reduce((s, i) => s + i.total, 0),
  }

  async function pay(inv) {
    await db.update('invoices', inv.id, { status: 'مدفوعة' })
    const v = visits.find((x) => x.visitId === inv.visitId)
    if (v) await db.update('visits', v.visitId, { status: 'مدفوع' }).catch(() => {})
    load()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">الفواتير <span className="text-sm text-primary/50">({rows.length})</span></h2>
        <div className="flex gap-2 items-center flex-wrap">
          {['الكل', 'مدفوعة', 'غير مدفوعة', 'نقدي', 'تأمين'].map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${filter === f ? 'bg-primary text-white' : 'bg-primary/6 text-primary/70 hover:bg-primary/12'}`}>{f}</button>
          ))}
          <Btn onClick={() => setShowNew(true)} disabled={uninvoiced.length === 0}><Plus size={15} /> فاتورة من زيارة</Btn>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 max-w-md">
        <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">محصل (مدفوعة)</div><div className="font-display font-bold text-emerald-700 text-lg">{money(totals.paid)}</div></Card>
        <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">مستحق (غير مدفوعة)</div><div className="font-display font-bold text-red-600 text-lg">{money(totals.open)}</div></Card>
      </div>

      <Card>
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>الفاتورة</Th><Th>التاريخ</Th><Th>المريض</Th><Th>الزيارة</Th><Th>النوع</Th><Th>الإجمالي (شامل الضريبة)</Th><Th>الحالة</Th><Th></Th>
          </tr></thead>
          <tbody>
            {filtered.map((i) => (
              <tr key={i.id} className="border-b border-primary/5 hover:bg-primary/2">
                <Td className="font-mono text-xs">{i.id}</Td>
                <Td>{i.date}</Td>
                <Td className="font-bold">{i.patientName}</Td>
                <Td className="font-mono text-xs">{i.visitId}</Td>
                <Td>{i.kind}{i.insurer ? ` — ${i.insurer}` : ''}</Td>
                <Td className="font-bold">{money(i.total)}</Td>
                <Td><Badge>{i.status}</Badge></Td>
                <Td>
                  <div className="flex gap-1">
                    <Btn size="sm" variant="ghost" onClick={() => setView(i)}><Printer size={13} /></Btn>
                    {i.status !== 'مدفوعة' && <Btn size="sm" variant="success" onClick={() => pay(i)}><Check size={13} /> تحصيل</Btn>}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        {filtered.length === 0 && <Empty />}
      </Card>

      {showNew && (
        <Modal title="إنشاء فاتورة من زيارة" onClose={() => setShowNew(false)}>
          {uninvoiced.length === 0 ? <Empty text="كل الزيارات لها فواتير" /> : (
            <div className="space-y-2">
              {uninvoiced.map((v) => (
                <button key={v.visitId} onClick={async () => { await db.action('invoice-from-visit', { visitId: v.visitId }); setShowNew(false); load() }}
                  className="w-full text-start rounded-xl border border-primary/10 hover:border-primary/40 px-4 py-3 transition">
                  <div className="font-bold text-sm">{v.patientName} — {v.specialty}</div>
                  <div className="text-xs text-primary/50">{v.visitId} · {v.date} · {money(v.amount)} · {v.payment}{v.insurer ? ` (${v.insurer})` : ''}</div>
                </button>
              ))}
            </div>
          )}
        </Modal>
      )}

      {view && <InvoiceView inv={view} onClose={() => setView(null)} />}
    </div>
  )
}

function InvoiceView({ inv, onClose }) {
  return (
    <Modal title={`فاتورة ${inv.id}`} onClose={onClose}>
      <div className="space-y-3 text-sm">
        <div className="flex justify-between text-primary/70">
          <span>{CLINIC.name}</span><span dir="ltr">{inv.date}</span>
        </div>
        <div className="bg-primary/4 rounded-xl p-3">
          <b>{inv.patientName}</b> ({inv.mrn}) — زيارة {inv.visitId}
          <div className="text-xs text-primary/60 mt-0.5">{inv.kind}{inv.insurer ? ` — ${inv.insurer}` : ''}</div>
        </div>
        <table className="w-full">
          <thead><tr className="text-[11px] text-primary/50 border-b border-primary/10">
            <th className="text-start py-1.5">البيان</th><th className="text-start">كمية</th><th className="text-start">سعر</th><th className="text-start">قيمة</th>
          </tr></thead>
          <tbody>
            {(inv.lines || []).map((l, i) => (
              <tr key={i} className="border-b border-primary/5">
                <Td>{l.label}</Td><Td>{l.qty}</Td><Td>{money(l.price)}</Td><Td>{money(l.qty * l.price)}</Td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="space-y-1 text-sm border-t border-primary/10 pt-2">
          <Row k="الإجمالي قبل الضريبة" v={money(inv.subtotal)} />
          <Row k="ضريبة القيمة المضافة (14%)" v={money(inv.vat)} />
          <Row k="الإجمالي المستحق" v={money(inv.total)} bold />
        </div>
        <div className="flex items-center justify-between pt-2">
          <Badge>{inv.status}</Badge>
          <Btn variant="secondary" onClick={() => window.print()}><Printer size={14} /> طباعة</Btn>
        </div>
      </div>
    </Modal>
  )
}

function Row({ k, v, bold }) {
  return <div className={`flex justify-between ${bold ? 'font-display font-bold text-primary text-base' : ''}`}><span>{k}</span><span>{v}</span></div>
}
