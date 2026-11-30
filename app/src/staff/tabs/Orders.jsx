import { useEffect, useState } from 'react'
import { FlaskConical, ScanLine, X } from 'lucide-react'
import BodyMap from '../BodyMap'
import PatientCard from '../PatientCard'
import ListToolbar, { applyFilters } from '../ListToolbar'
import { db } from '../../lib/api'
import { Card, Btn, Badge, Empty, Spinner, Field, Textarea, money } from '../ui'
import { can } from '../../lib/session'

const FLOW = ['تم الطلب', 'مع الفني', 'جاري التنفيذ', 'النتيجة جاهزة', 'تمت الطباعة', 'تم التسليم للمريض']
const NEXT = { 'تم الطلب': 'استلام الفني', 'مع الفني': 'بدء التنفيذ', 'جاري التنفيذ': 'النتيجة جاهزة', 'النتيجة جاهزة': 'طباعة', 'تمت الطباعة': 'تسليم للمريض' }

export default function OrdersTab() {
  const [rows, setRows] = useState(null)
  const [filter, setFilter] = useState('الكل')
  const [q, setQ] = useState('')
  const [editResult, setEditResult] = useState(null)
  const [resultText, setResultText] = useState('')
  const [attach, setAttach] = useState(null)
  const [xray, setXray] = useState(null)
  const [cardPatient, setCardPatient] = useState(null)
  const patientsRef = { current: null }

  async function openPatient(o) {
    try {
      if (!patientsRef.current) patientsRef.current = await db.list('patients')
      const p = (patientsRef.current || []).find((x) => x.mrn === o.mrn)
      setCardPatient(p || { mrn: o.mrn, name: o.patientName })
    } catch { setCardPatient({ mrn: o.mrn, name: o.patientName }) }
  }

  const load = () => db.list('orders').then((r) => setRows(r.sort((a, b) => b.orderNo.localeCompare(a.orderNo)))).catch(() => setRows([]))
  useEffect(() => { load() }, [])

  if (!rows) return <Spinner />
  const filtered = applyFilters(filter === 'الكل' ? rows : rows.filter((o) => o.status === filter), q, {},
    (o) => `${o.orderNo} ${o.patientName || ''} ${o.mrn || ''} ${o.test || ''} ${o.type || ''} ${o.bodyPart || ''}`)

  async function advance(o) {
    await db.action('order-advance', { orderNo: o.orderNo })
    load()
  }

  async function saveResult() {
    await db.action('order-advance', {
      orderNo: editResult.orderNo, status: editResult.status, result: resultText,
      ...(attach ? { attachmentName: attach.name, attachmentData: attach.data } : {}),
    })
    setAttach(null)
    setEditResult(null)
    load()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">طلبات التحاليل والأشعة <span className="text-sm text-primary/50">({rows.length})</span></h2>
        <div className="flex gap-1 flex-wrap">
          {['الكل', ...FLOW].map((s) => (
            <button key={s} onClick={() => setFilter(s)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${filter === s ? 'bg-primary text-white' : 'bg-primary/6 text-primary/70 hover:bg-primary/12'}`}>
              {s}
            </button>
          ))}
        </div>
      </div>

      <ListToolbar
        page="orders"
        q={q} setQ={setQ} placeholder="ابحث برقم الطلب أو اسم المريض أو الفحص"
        chips={['الكل', ...FLOW].map((s) => ({ label: s, active: filter === s, onClick: () => setFilter(s) }))}
        exportName={`orders-${new Date().toISOString().slice(0, 10)}`} exportTitle="طلبات التحاليل والأشعة"
        exportHeaders={['الطلب', 'المريض', 'رقم الملف', 'النوع', 'الفحص', 'الحالة', 'النتيجة', 'السعر']}
        exportRows={filtered.map((o) => [o.orderNo, o.patientName, o.mrn, o.type, o.test, o.status, o.result || '', o.price])}
      />

      {filtered.length === 0 ? <Card><Empty /></Card> : (
        <div className="space-y-2">
          {filtered.map((o) => (
            <Card key={o.orderNo} className="p-3.5 cursor-pointer hover:border-primary/30 transition" onClick={() => openPatient(o)} title="اضغط لفتح ملف المريض">
              <div className="flex items-center gap-3 flex-wrap">
                <div className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${o.type === 'معمل' ? 'bg-sky-50 text-sky-600' : 'bg-violet-50 text-violet-600'}`}>
                  {o.type === 'معمل' ? <FlaskConical size={18} /> : <ScanLine size={18} />}
                </div>
                <div className="flex-1 min-w-[180px]">
                  <div className="font-bold text-sm">{o.test} {o.bodyPart && <span className="text-primary/50 font-normal">— {o.bodyPart}</span>}</div>
                  <div className="text-xs text-primary/55 mt-0.5">
                    <span className="font-mono">{o.orderNo}</span> · {o.patientName} ({o.mrn}) · {o.date} · {money(o.price)}
                    {o.visitId && <span> · زيارة {o.visitId}</span>}
                  </div>
                </div>
                <Badge>{o.status}</Badge>
                <div className="flex gap-1.5" onClick={(e) => e.stopPropagation()}>
                  {o.type === 'أشعة' && (
                    <button onClick={() => setXray(o)} title="عرض الأشعة"
                      className="flex flex-col items-center justify-center gap-0.5 w-14 rounded-lg bg-[#0b1428] border border-[#24365e] text-[#bcd2ff] hover:bg-[#142344] transition py-1.5 shadow-[inset_0_0_12px_rgba(60,100,200,0.25)]">
                      <ScanLine size={13} />
                      <span className="text-[9px] font-bold leading-none">عرض الأشعة</span>
                    </button>
                  )}
                  <Btn size="sm" variant="ghost" onClick={() => { setEditResult(o); setResultText(o.result || ''); setAttach(null) }}>النتيجة</Btn>
                  {o.attachmentData && <a href={o.attachmentData} target="_blank" rel="noreferrer" className="px-2 py-1.5 rounded-lg bg-secondary/15 text-secondary text-[11px] font-bold hover:bg-secondary/25">المرفق</a>}
                  {o.status !== 'تم التسليم للمريض' && can('edit','orders') && <Btn size="sm" onClick={() => advance(o)}>{NEXT[o.status] || 'التالي'}</Btn>}
                </div>
              </div>
              {o.result && <div className="mt-2 text-xs bg-emerald-50/60 text-emerald-900 rounded-lg px-3 py-2">النتيجة: {o.result}</div>}
            </Card>
          ))}
        </div>
      )}

      {xray && <XrayView o={xray} onClose={() => setXray(null)} />}

      {cardPatient && <PatientCard patient={cardPatient} onClose={() => setCardPatient(null)} />}

      {editResult && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-primary/30 backdrop-blur-sm p-4" onClick={() => setEditResult(null)}>
          <div className="bg-[rgb(var(--color-bg))] rounded-2xl shadow-2xl w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display font-bold text-primary mb-3">نتيجة {editResult.orderNo} — {editResult.test}</h3>
            <Field label="النتيجة"><Textarea rows={4} value={resultText} onChange={(e) => setResultText(e.target.value)} placeholder="مثال: النتيجة في المعدل الطبيعي" /></Field>
            <Field label="مرفق النتيجة (PDF أو صورة — اختياري)">
              <input type="file" accept="application/pdf,image/*" className="text-xs"
                onChange={(e) => {
                  const f = e.target.files && e.target.files[0]
                  if (!f) return setAttach(null)
                  if (f.size > 800 * 1024) { alert('الملف أكبر من 800KB'); e.target.value = ''; return }
                  const r = new FileReader()
                  r.onload = () => setAttach({ name: f.name, data: r.result })
                  r.readAsDataURL(f)
                }} />
              {attach && <div className='text-[11px] text-emerald-700 font-bold mt-1'>مرفق جاهز: {attach.name}</div>}
            </Field>
            <div className="flex gap-2 mt-3">
              {can('edit','orders') && (<Btn onClick={saveResult} className="flex-1">حفظ النتيجة</Btn>)}
              <Btn variant="ghost" onClick={() => setEditResult(null)}>إلغاء</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}


function XrayView({ o, onClose }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/85 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl overflow-hidden bg-[#070d1a] text-[#cfe0ff] shadow-2xl border border-[#1c2a4a]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between px-4 pt-3 pb-2 font-mono text-[10px] leading-relaxed">
          <div>
            <div className="font-bold text-[#e8f1ff] text-xs">{o.patientName}</div>
            <div className="text-[#7f9cd8]">{o.mrn}</div>
          </div>
          <div className="text-center">
            <div className="font-bold text-[#e8f1ff] text-xs">{o.test}</div>
            {o.bodyPart && <div className="text-[#7f9cd8]">{o.bodyPart}</div>}
          </div>
          <div className="text-left">
            <div>{o.date}</div>
            <div className="text-[#7f9cd8]">{o.orderNo}</div>
          </div>
        </div>
        <div className="relative mx-4 rounded-xl border border-[#1c2a4a] overflow-hidden"
          style={{ background: 'radial-gradient(ellipse at 50% 40%, #101c38 0%, #060b18 70%)' }}>
          {o.attachmentData ? (
            <img src={o.attachmentData} alt="فيلم الأشعة" className="w-full max-h-[380px] object-contain"
              style={{ filter: 'invert(0.92) grayscale(1) contrast(1.2) brightness(0.95)' }} />
          ) : (
            <BodyMap value={o.bodyPart} xray height={360} />
          )}
          <div className="absolute top-2 start-2 font-mono text-[9px] text-[#5d7bb8]">NOOR IMAGING — SIM</div>
          <div className="absolute bottom-2 end-2 font-mono text-[9px] text-[#5d7bb8]" dir="ltr">{o.orderNo}</div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[10px] font-bold text-[#7f9cd8] mb-1">تقرير الأشعة</div>
          <p className="text-sm leading-relaxed">{o.result || 'لم تُسجل النتيجة بعد'}</p>
          <div className="flex items-center justify-between mt-3">
            <span className="text-[9px] text-[#5d7bb8] font-mono">عرض محاكى — لغرض العرض التجريبي</span>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 text-[#9db6e8]"><X size={16} /></button>
          </div>
        </div>
      </div>
    </div>
  )
}
