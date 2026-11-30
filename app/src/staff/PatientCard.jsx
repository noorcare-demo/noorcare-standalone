import { useEffect, useState } from 'react'
import { Printer, FileText, Receipt, Eye, Stethoscope, FlaskConical, Wallet } from 'lucide-react'
import { db } from '../lib/api'
import { clinic } from '../lib/clinic'
import { isDoctor } from '../lib/session'
import { printInvoiceWithQR, printStatement, printPatientSummary } from '../lib/print'
import { CLINIC } from '../data/clinic'
import { InvoiceView } from './tabs/Invoices'
import { Badge, Btn, Empty, Spinner, Modal, TableWrap, Th, Td, money } from './ui'

export default function PatientCard({ patient, onClose }) {
  const [visits, setVisits] = useState(null)
  const [orders, setOrders] = useState(null)
  const [invoices, setInvoices] = useState(null)
  const [openInv, setOpenInv] = useState(null)

  useEffect(() => {
    db.list('visits', { mrn: patient.mrn }).then(setVisits).catch(() => setVisits([]))
    db.list('orders', { mrn: patient.mrn }).then(setOrders).catch(() => setOrders([]))
    db.list('invoices', { mrn: patient.mrn }).then(setInvoices).catch(() => setInvoices([]))
  }, [patient.mrn])

  const doctorView = isDoctor()
  const invTotal = (invoices || []).reduce((s, i) => s + i.total, 0)
  const invPaid = (invoices || []).filter((i) => i.status === 'مدفوعة').reduce((s, i) => s + i.total, 0)
  const prescriptions = (visits || []).filter((v) => (v.prescription || '').trim())

  return (
    <Modal title={`ملف المريض — ${patient.name}`} onClose={onClose} wide>
      {/* ثلاث مجموعات واضحة: بيانات المريض / الملخص المالي / إجراءات الملف */}
      <div className={`grid gap-3 mb-5 ${doctorView ? '' : 'lg:grid-cols-[1.5fr_1fr_1fr]'}`}>
        <div className="rounded-2xl border border-primary/10 bg-primary/[0.03] p-3">
          <div className="text-[10px] font-bold text-primary/50 mb-2">بيانات المريض</div>
          <div className="grid grid-cols-2 gap-2">
            <Info label="كود المريض" value={patient.mrn} mono />
            <Info label="الهاتف" value={patient.phone} mono />
            <Info label="الهوية / الإقامة" value={patient.nationalId || '—'} mono />
            <Info label="النوع / السن" value={`${patient.gender || '—'} · ${patient.age ?? '—'}`} />
            <Info label="التأمين" value={patient.insurer || 'نقدي'} />
            <Info label="الزيارات" value={(visits || []).length} />
          </div>
        </div>

        {!doctorView && <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3">
          <div className="text-[10px] font-bold text-emerald-800/70 mb-2 flex items-center gap-1"><Wallet size={12} /> الملخص المالي</div>
          <div className="space-y-1.5 text-sm">
            <Line k="إجمالي الفواتير" v={money(invTotal)} />
            <Line k="المحصل" v={money(invPaid)} tone="text-emerald-700" />
            <Line k="المتبقي" v={money(invTotal - invPaid)} tone={invTotal - invPaid > 0 ? 'text-red-600' : 'text-primary'} />
            <div className="text-[11px] text-emerald-800/60 pt-1">{(invoices || []).length} فاتورة مسجلة</div>
          </div>
        </div>}

        {!doctorView && <div className="rounded-2xl border border-primary/15 bg-white p-3">
          <div className="text-[10px] font-bold text-primary/50 mb-2 flex items-center gap-1"><Printer size={12} /> إجراءات وطباعة</div>
          <div className="space-y-2">
            <Btn size="sm" variant="secondary" className="w-full justify-center" disabled={!invoices}
              onClick={() => printStatement(patient, invoices || [], clinic())}>
              <FileText size={13} /> كشف حساب المريض
            </Btn>
            <Btn size="sm" variant="secondary" className="w-full justify-center" disabled={!visits}
              onClick={() => printPatientSummary(patient, { visits: visits || [], orders: orders || [], invoices: invoices || [] }, clinic())}>
              <Stethoscope size={13} /> ملخص الملف الطبي
            </Btn>
            <Btn size="sm" variant="ghost" className="w-full justify-center" disabled={!invoices || invoices.length === 0}
              onClick={() => { const last = invoices.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)))[0]; if (last) setOpenInv(last) }}>
              <Receipt size={13} /> آخر فاتورة
            </Btn>
          </div>
        </div>}
      </div>
      {patient.notes && <p className="text-xs text-primary/60 mb-4 bg-primary/4 rounded-xl p-3">{patient.notes}</p>}

      {!doctorView && <h4 className="font-display font-bold text-primary text-sm mb-2">الفواتير</h4>}
      {doctorView ? null : !invoices ? <Spinner /> : invoices.length === 0 ? <Empty text="لا توجد فواتير" /> : (
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>الفاتورة</Th><Th>التاريخ</Th><Th>النوع</Th><Th>الإجمالي</Th><Th>الحالة</Th><Th>إجراءات</Th>
          </tr></thead>
          <tbody>
            {invoices.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).map((i) => (
              <tr key={i.id} className="border-b border-primary/5">
                <Td className="font-mono text-xs">{i.id}</Td>
                <Td>{i.date}</Td>
                <Td>{i.kind}{i.insurer && i.insurer !== 'نقدي' ? ` — ${i.insurer}` : ''}</Td>
                <Td className="font-bold">{money(i.total)}</Td>
                <Td><Badge>{i.status}</Badge></Td>
                <Td>
                  <div className="flex gap-1">
                    <Btn size="sm" variant="ghost" onClick={() => setOpenInv(i)}><Eye size={13} /> فتح</Btn>
                    <Btn size="sm" variant="ghost" onClick={() => printInvoiceWithQR(i, clinic(), CLINIC.vatNo)}><Printer size={13} /> {i.status === 'مدفوعة' ? 'إيصال' : 'فاتورة'}</Btn>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}

      <h4 className="font-display font-bold text-primary text-sm mt-5 mb-2">الزيارات الطبية</h4>
      {!visits ? <Spinner /> : visits.length === 0 ? <Empty text="لا توجد زيارات مسجلة" /> : (
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>الزيارة</Th><Th>التاريخ</Th><Th>الطبيب</Th><Th>التخصص</Th><Th>التشخيص</Th><Th>المبلغ</Th><Th>الدفع</Th>
          </tr></thead>
          <tbody>
            {visits.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).map((v) => (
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
      {!visits ? <Spinner /> : prescriptions.length === 0 ? <Empty text="لا توجد وصفات مسجلة" /> : (
        <div className="space-y-2">
          {prescriptions.sort((a, b) => String(b.date).localeCompare(String(a.date))).map((v) => (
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

      <h4 className="font-display font-bold text-primary text-sm mt-5 mb-2 flex items-center gap-1"><FlaskConical size={14} /> التحاليل والأشعة</h4>
      {!orders ? <Spinner /> : orders.length === 0 ? <Empty text="لا توجد طلبات معمل أو أشعة" /> : (
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>الطلب</Th><Th>النوع</Th><Th>الفحص</Th><Th>العضو</Th><Th>الحالة</Th><Th>النتيجة</Th>
          </tr></thead>
          <tbody>
            {orders.slice().sort((a, b) => String(a.orderNo).localeCompare(String(b.orderNo))).map((o) => (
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

      {openInv && <InvoiceView inv={openInv} onClose={() => setOpenInv(null)} />}
    </Modal>
  )
}

function Info({ label, value, mono }) {
  return (
    <div className="bg-white rounded-xl p-2.5 border border-primary/5">
      <div className="text-[10px] text-primary/50 font-bold mb-0.5">{label}</div>
      <div className={`font-bold text-primary ${mono ? 'font-mono text-xs' : ''}`} dir={mono ? 'ltr' : undefined}>{value}</div>
    </div>
  )
}

function Line({ k, v, tone = 'text-primary' }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] text-primary/60 font-bold">{k}</span>
      <span className={`font-display font-bold ${tone}`}>{v}</span>
    </div>
  )
}
