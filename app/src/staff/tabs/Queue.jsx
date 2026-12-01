import { useState } from 'react'
import { db } from '../../lib/api'
import PatientCard from '../PatientCard'
import { Card, Btn, Badge, Empty, Spinner, useAsync, TableWrap, Th, Td } from '../ui'
import { ListOrdered, RefreshCw, CalendarClock } from 'lucide-react'
import { can } from '../../lib/session'

const STAGES = ['جديد', 'جاري', 'تم']

export default function QueueTab() {
  const today = new Date().toISOString().slice(0, 10)
  const [date, setDate] = useState(today)
  const [tick, setTick] = useState(0)
  const [cardPatient, setCardPatient] = useState(null)
  const { loading, data, error } = useAsync(
    () => Promise.all([db.list('visits'), db.list('docschedule')]),
    [date, tick],
  )
  if (loading) return <Spinner />
  if (error) return <Empty text={error.message} />

  const [visits, schedules] = data
  const dayVisits = visits.filter((v) => v.date === date)
  const doctors = [...new Set(dayVisits.map((v) => v.doctor))]
  const patientsRef = { current: null }

  async function openPatient(v) {
    try {
      if (!patientsRef.current) patientsRef.current = await db.list('patients')
      const p = (patientsRef.current || []).find((x) => x.mrn === v.mrn)
      setCardPatient(p || { mrn: v.mrn || '—', name: v.patientName })
    } catch { setCardPatient({ mrn: v.mrn || '—', name: v.patientName }) }
  }

  async function setStage(v, stage) {
    await db.update('visits', v.visitId, { stage })
    setTick((t) => t + 1)
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-primary text-lg flex items-center gap-2">
          <ListOrdered size={20} /> الجدولة ودور الانتظار
        </h2>
        <div className="flex items-center gap-2">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
            className="rounded-xl border border-primary/15 bg-white px-3 py-2 text-sm outline-none focus:border-primary/50" />
          <Btn variant="ghost" size="sm" onClick={() => setTick((t) => t + 1)}><RefreshCw size={14} /> تحديث</Btn>
        </div>
      </div>

      {doctors.length === 0 && <Empty text="لا توجد زيارات في هذا اليوم" />}
      <div className="grid lg:grid-cols-2 gap-4">
        {doctors.map((doc) => {
          const rows = dayVisits.filter((v) => v.doctor === doc)
            .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
          const servingIdx = rows.findIndex((v) => v.stage === 'جاري')
          const spec = rows[0]?.specialty || ''
          return (
            <Card key={doc} className="!p-0 overflow-hidden">
              <div className="bg-primary/6 px-4 py-3 flex items-center justify-between">
                <div className="font-display font-bold text-primary">{doc}</div>
                <div className="text-xs text-primary/50">{spec} · {rows.length} حالة</div>
              </div>
              <div className="divide-y divide-primary/6">
                {rows.map((v, i) => {
                  const isServing = v.stage === 'جاري'
                  const isDone = v.stage === 'تم'
                  return (
                    <div key={v.visitId} onClick={() => openPatient(v)} title="اضغط لفتح ملف المريض" className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer hover:bg-primary/[0.03] ${isServing ? 'bg-amber-50/60' : ''}`}>
                      <div className={`w-8 h-8 rounded-full grid place-items-center font-display font-black text-sm shrink-0 ${
                        isServing ? 'bg-amber-500 text-white' : isDone ? 'bg-primary/10 text-primary/40' : 'bg-primary text-white'}`}>
                        {i + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className={`text-sm font-bold ${isDone ? 'text-primary/40 line-through' : 'text-primary'}`}>{v.patientName}</div>
                        <div className="text-[11px] text-primary/40">{v.visitId}{v.complaint ? ` · ${v.complaint}` : ''}</div>
                      </div>
                      <Badge>{v.stage || 'جديد'}</Badge>
                      {!isDone && can('edit','visits') && (
                        <Btn size="sm" variant={isServing ? 'success' : 'secondary'}
                          onClick={(e) => { e.stopPropagation(); setStage(v, isServing ? 'تم' : 'جاري') }}>
                          {isServing ? 'إنهاء' : 'نداء'}
                        </Btn>
                      )}
                    </div>
                  )
                })}
              </div>
              <div className="px-4 py-2 bg-primary/3 text-[11px] text-primary/50 font-semibold">
                {servingIdx >= 0 ? `الطبيب الآن مع رقم ${servingIdx + 1}` : 'لا توجد حالة مع الطبيب حاليًا'}
                {' — '}{rows.filter((v) => v.stage !== 'تم').length} في الانتظار
              </div>
            </Card>
          )
        })}
      </div>

      {cardPatient && <PatientCard patient={cardPatient} onClose={() => setCardPatient(null)} />}

      <Card>
        <div className="px-4 py-3 border-b border-primary/8 font-display font-bold text-primary flex items-center gap-2">
          <CalendarClock size={18} /> جداول الأطباء الأسبوعية
        </div>
        <TableWrap>
          <thead><tr><Th>الطبيب</Th><Th>التخصص</Th><Th>الأيام</Th><Th>من</Th><Th>إلى</Th><Th>الغرفة</Th><Th>مدة الكشف</Th></tr></thead>
          <tbody>
            {schedules.map((s) => (
              <tr key={s.id} className="border-t border-primary/6">
                <Td className="font-bold text-primary">{s.doctor}</Td>
                <Td>{s.specialty}</Td>
                <Td>{s.days}</Td>
                <Td>{s.from}</Td>
                <Td>{s.to}</Td>
                <Td>{s.room}</Td>
                <Td>{s.slotMinutes} دقيقة</Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      </Card>
    </div>
  )
}
