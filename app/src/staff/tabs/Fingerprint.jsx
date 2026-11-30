import { useEffect, useState } from 'react'
import { Fingerprint, LogIn, LogOut, Clock3 } from 'lucide-react'
import { db } from '../../lib/api'
import { Card, Btn, Badge, Empty, Spinner, TableWrap, Th, Td, Select } from '../ui'

// شاشة بصمة الحضور (محاكاة): الموظف يختار اسمه ويضغط زر البصمة لتسجيل حضور أو انصراف
export default function FingerprintTab() {
  const [employees, setEmployees] = useState(null)
  const [log, setLog] = useState([])
  const [empId, setEmpId] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [pressed, setPressed] = useState(false)

  const loadLog = () => db.list('attlog').then((r) => setLog(r.sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || ''))))).catch(() => setLog([]))

  useEffect(() => {
    db.list('employees').then((r) => {
      const sorted = r.sort((a, b) => a.name.localeCompare(b.name, 'ar'))
      setEmployees(sorted)
      setEmpId((sorted[0] || {}).empId || '')
    }).catch(() => setEmployees([]))
    loadLog()
  }, [])

  if (!employees) return <Spinner />

  async function punch() {
    if (!empId || busy) return
    setBusy(true); setError(''); setPressed(true)
    try {
      const res = await db.action('fingerprint-punch', { empId })
      setResult(res)
      loadLog()
    } catch (e) { setError(e.message) }
    setBusy(false)
    setTimeout(() => setPressed(false), 700)
  }

  const emp = employees.find((e) => e.empId === empId)
  const today = new Date().toISOString().slice(0, 10)
  const todayRows = log.filter((r) => r.date === today)

  return (
    <div className="space-y-4">
      <h2 className="font-display font-bold text-xl text-primary flex items-center gap-2"><Fingerprint size={22} /> بصمة الحضور والانصراف</h2>
      <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 font-bold">
        جهاز بصمة محاكى للعرض — التسجيل حقيقي داخل النظام: يغذي سجل الحضور الشهري وخصومات التأخير في مسير المرتبات تلقائياً.
      </div>

      <div className="grid md:grid-cols-2 gap-4 items-start">
        <Card className="p-6 flex flex-col items-center gap-4">
          <div className="w-full max-w-xs">
            <Select value={empId} onChange={(e) => setEmpId(e.target.value)}>
              {employees.map((e) => <option key={e.empId} value={e.empId}>{e.name} — {e.jobTitle || e.empId}</option>)}
            </Select>
          </div>
          <button onClick={punch} disabled={busy || !empId}
            className={`w-40 h-40 rounded-full grid place-items-center transition-all duration-300 border-4 ${pressed ? 'scale-90 border-emerald-500 bg-emerald-100' : 'border-primary/25 bg-primary/5 hover:border-primary/50 hover:bg-primary/10'} disabled:opacity-50`}>
            <Fingerprint size={72} className={pressed ? 'text-emerald-600' : 'text-primary'} />
          </button>
          <div className="text-sm text-primary/60 font-bold">{busy ? 'جارٍ قراءة البصمة…' : 'اضغط لتسجيل البصمة'}</div>
          {error && <div className="text-sm text-red-600 font-bold">{error}</div>}
          {result && (
            <div className={`w-full rounded-xl border p-4 text-center space-y-1 ${result.type === 'حضور' ? 'border-emerald-200 bg-emerald-50' : 'border-sky-200 bg-sky-50'}`}>
              <div className="flex items-center justify-center gap-2 font-bold text-lg">
                {result.type === 'حضور' ? <LogIn size={20} className="text-emerald-700" /> : <LogOut size={20} className="text-sky-700" />}
                {result.type === 'حضور' ? 'تم تسجيل الحضور' : 'تم تسجيل الانصراف'} — {emp?.name}
              </div>
              <div className="text-sm" dir="ltr">
                {result.type === 'حضور' ? `في ${result.row.in}` : `${result.row.in} → ${result.row.out} · ${result.row.hours} ساعة`}
              </div>
              {result.type === 'حضور' && (result.lateMinutes > 0
                ? <div className="text-sm font-bold text-amber-700">متأخر {result.lateMinutes} دقيقة — سيُحتسب في خصم الشهر</div>
                : result.afterShift
                  ? <div className="text-sm font-bold text-sky-700">تسجيل بعد نهاية المناوبة — لا يُحتسب تأخيراً</div>
                  : <div className="text-sm font-bold text-emerald-700">في الموعد ✓</div>)}
              <div className="text-[10px] text-amber-600 font-bold">بصمة محاكاة</div>
            </div>
          )}
        </Card>

        <Card className="p-4">
          <h3 className="font-bold text-primary mb-2 flex items-center gap-1.5"><Clock3 size={15} /> سجل اليوم ({todayRows.length})</h3>
          {todayRows.length === 0 ? <Empty text="لا توجد بصمات اليوم بعد" /> : (
            <div className="space-y-1.5 max-h-80 overflow-y-auto pe-1">
              {todayRows.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-xl bg-primary/[0.04] border border-primary/10 px-3 py-2 text-sm">
                  <div>
                    <b>{r.name}</b>
                    <div className="text-[11px] text-primary/50" dir="ltr">{r.in} → {r.out || '…'}</div>
                  </div>
                  <div className="text-start">
                    {r.lateMinutes > 0 ? <Badge>تأخير {r.lateMinutes} د</Badge> : <Badge>في الموعد</Badge>}
                    <div className="text-[9px] text-primary/40 mt-0.5">{r.method}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card>
        <h3 className="font-bold text-primary mb-2">سجل البصمة الكامل</h3>
        <TableWrap>
          <thead><tr className="border-b border-primary/10 bg-primary/3">
            <Th>الموظف</Th><Th>التاريخ</Th><Th>حضور</Th><Th>انصراف</Th><Th>التأخير</Th><Th>الطريقة</Th>
          </tr></thead>
          <tbody>
            {log.map((r) => (
              <tr key={r.id} className="border-b border-primary/5">
                <Td className="font-bold">{r.name}</Td>
                <Td dir="ltr">{r.date}</Td>
                <Td dir="ltr">{r.in}</Td>
                <Td dir="ltr">{r.out || <span className="text-primary/40">لم ينصرف</span>}</Td>
                <Td>{r.lateMinutes > 0 ? <span className="text-amber-700 font-bold">{r.lateMinutes} دقيقة</span> : '—'}</Td>
                <Td className="text-xs text-primary/50">{r.method}</Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
        {log.length === 0 && <Empty text="لا توجد بصمات مسجلة" />}
      </Card>
    </div>
  )
}
