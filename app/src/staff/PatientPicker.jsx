// اختيار المريض: مريض مسجل (بحث) أو مريض جديد بملف كامل — يُستخدم في الزيارة والفاتورة المباشرة والحجز
import { useEffect, useMemo, useState } from 'react'
import { db } from '../lib/api'
import { Btn, Field, Input, Select } from './ui'

export const INSURER_OPTIONS = ['نقدي', 'التعاونية', 'بوبا العربية', 'ميدغلف', 'الراجحي تكافل', 'ملاذ', 'أخرى']

export default function PatientPicker({ value, onPick, note }) {
  const [mode, setMode] = useState('existing') // existing | new
  const [patients, setPatients] = useState([])
  const [q, setQ] = useState('')
  const [form, setForm] = useState({ name: '', phone: '', nationalId: '', gender: 'أنثى', age: '', insurer: 'نقدي' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  useEffect(() => { db.list('patients').then((r) => setPatients(r)).catch(() => setPatients([])) }, [])

  const matches = useMemo(() => {
    const s = q.trim()
    const list = s
      ? patients.filter((p) => (p.name || '').includes(s) || (p.phone || '').includes(s) || (p.nationalId || '').includes(s) || (p.mrn || '').includes(s))
      : patients.slice().sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'))
    return list.slice(0, 8)
  }, [q, patients])

  const digits = (v) => String(v || '').replace(/\D/g, '')

  async function create() {
    setError(''); setInfo('')
    if (!form.name.trim()) return setError('اكتب اسم المريض')
    if (!form.phone.trim()) return setError('اكتب رقم الجوال')
    // نفس رقم الجوال = نفس المريض: نختار الملف الموجود بدل إنشاء ملف مكرر
    const same = patients.find((p) => digits(p.phone) && digits(p.phone) === digits(form.phone))
    if (same) {
      onPick(same); setQ(same.name); setMode('existing')
      setInfo(`رقم الجوال مسجل بالفعل للمريض ${same.name} — تم اختيار ملفه (${same.mrn}) بدل إنشاء ملف مكرر.`)
      return
    }
    setBusy(true)
    try {
      const p = await db.insert('patients', {
        name: form.name.trim(), phone: form.phone.trim(),
        nationalId: form.nationalId.trim(), gender: form.gender,
        age: form.age === '' ? null : Number(form.age),
        insurer: form.insurer, notes: 'أُنشئ من شاشة إدخال سريع',
      })
      setPatients((rows) => [...rows, p])
      onPick(p)
      setForm({ name: '', phone: '', nationalId: '', gender: 'أنثى', age: '', insurer: 'نقدي' })
      setQ(p.name)
      setMode('existing')
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  const picked = patients.find((p) => p.mrn === value)

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-primary/6 p-1 text-xs font-semibold">
        <button type="button" onClick={() => setMode('existing')} className={`rounded-lg py-2 transition ${mode === 'existing' ? 'bg-white text-primary shadow' : 'text-primary/50'}`}>مريض مسجل — بحث بالاسم أو الهاتف</button>
        <button type="button" onClick={() => setMode('new')} className={`rounded-lg py-2 transition ${mode === 'new' ? 'bg-white text-primary shadow' : 'text-primary/50'}`}>+ مريض جديد — ملف كامل</button>
      </div>

      {mode === 'existing' ? (
        <div className="space-y-2">
          <Field label="ابحث عن المريض" required>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="الاسم أو الجوال أو رقم الهوية أو رقم الملف" />
          </Field>
          {picked && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              <b>{picked.name}</b> · <span className="font-mono">{picked.mrn}</span> · <span dir="ltr">{picked.phone}</span>
              {picked.nationalId ? <> · هوية <span dir="ltr">{picked.nationalId}</span></> : null}
            </div>
          )}
          <div className="max-h-44 overflow-auto rounded-xl border border-primary/10 divide-y divide-primary/5">
            {matches.length === 0 ? (
              <div className="p-3 text-center text-xs text-primary/40">لا يوجد مريض مطابق — بدّل إلى «مريض جديد»</div>
            ) : matches.map((p) => (
              <button key={p.mrn} type="button" onClick={() => onPick(p)}
                className={`w-full text-right px-3 py-2 hover:bg-primary/5 ${p.mrn === value ? 'bg-primary/8' : ''}`}>
                <div className="text-sm font-semibold text-primary">{p.name}</div>
                <div className="text-[11px] text-primary/50"><span className="font-mono">{p.mrn}</span> · <span dir="ltr">{p.phone}</span>{p.insurer ? <> · {p.insurer}</> : null}</div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="اسم المريض" required><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="رقم الجوال" required><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} dir="ltr" /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="رقم الهوية / الإقامة"><Input value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} dir="ltr" /></Field>
            <Field label="النوع">
              <Select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}><option>أنثى</option><option>ذكر</option></Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="السن"><Input type="number" min="0" max="120" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} dir="ltr" /></Field>
            <Field label="التأمين">
              <Select value={form.insurer} onChange={(e) => setForm({ ...form, insurer: e.target.value })}>
                {INSURER_OPTIONS.map((i) => <option key={i}>{i}</option>)}
              </Select>
            </Field>
          </div>
          <Btn onClick={create} disabled={busy} className="w-full">{busy ? 'جاري الإضافة…' : 'إضافة المريض واختياره'}</Btn>
          <p className="text-[11px] text-primary/45 leading-relaxed">يُضاف المريض لملفات المرضى فوراً برقم ملف جديد ويُختار هنا تلقائياً.</p>
        </div>
      )}
      {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
      {info && <p className="text-xs text-emerald-700 font-semibold">{info}</p>}
      {note && <p className="text-[11px] text-primary/45 leading-relaxed">{note}</p>}
    </div>
  )
}
