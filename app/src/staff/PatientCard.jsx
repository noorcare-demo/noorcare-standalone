import { useEffect, useState } from 'react'
import { db } from '../lib/api'
import { Badge, Empty, Spinner, Modal, TableWrap, Th, Td, money } from './ui'

export default function PatientCard({ patient, onClose }) {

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
