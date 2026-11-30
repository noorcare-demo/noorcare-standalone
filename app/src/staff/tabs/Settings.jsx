import { useEffect, useState } from 'react'
import { Save, Building2, Landmark, Blocks } from 'lucide-react'
import { db } from '../../lib/api'
import { applySettings } from '../../lib/settings'
import { Card, Btn, Field, Input, Select, Spinner } from '../ui'
import { can } from '../../lib/session'

const MODULE_LABELS = {
  queue: 'الجدولة ودور الانتظار',
  claims: 'التأمين والمطالبات',
  kpis: 'لوحة المؤشرات',
  audit: 'سجل التدقيق',

  orders: 'التحاليل والأشعة', invoices: 'الفواتير', pharmacy: 'الصيدلية', purchases: 'المشتريات',
  inventory: 'المخزون', accounting: 'المحاسبة', payroll: 'المرتبات', leaves: 'الإجازات والتذاكر',
  employees: 'الموظفون', messages: 'الرسائل', reports: 'التقارير', commissions: 'عمولات الأطباء',
  users: 'المستخدمون', attendance: 'المناوبات والحضور',
}

const COUNTRY_INFO = {
  SA: 'السعودية: GOSI موظف 9.75% ومنشأة 11.75% (حد أقصى للأجر 45,000)، بدل سكن 25% ومواصلات 10%، مكافأة نهاية خدمة: نصف شهر لكل سنة من أول 5 سنوات ثم شهر كامل.',
  EG: 'مصر: تأمينات اجتماعية موظف 11% ومنشأة 18.75% (حد أقصى للأجر التأميني 12,600)، بدون بدلات افتراضية.',
}

export default function SettingsTab() {
  const [s, setS] = useState(null)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { db.list('settings').then((r) => setS(r[0])).catch(() => setS(null)) }, [])
  if (!s) return <Spinner />

  const set = (k) => (e) => { setS({ ...s, [k]: e.target.value }); setSaved(false) }
  const setNum = (k) => (e) => { setS({ ...s, [k]: Number(e.target.value) || 0 }); setSaved(false) }
  const toggleModule = (k) => { setS({ ...s, modules: { ...s.modules, [k]: !s.modules?.[k] } }); setSaved(false) }

  async function save() {
    setError('')
    try {
      const { id, createdAt, updatedAt, ...patch } = s
      await db.update('settings', 'main', patch)
      applySettings(s)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (e) { setError(e.message) }
  }

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-bold text-xl text-primary">الإعدادات</h2>
        {can('edit','settings') && (<Btn onClick={save}><Save size={15} /> {saved ? '✓ حُفظ' : 'حفظ التغييرات'}</Btn>)}
      </div>
      {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

      <Card className="p-4 space-y-3">
        <h3 className="font-bold text-primary flex items-center gap-2"><Building2 size={16} /> بيانات المجمع</h3>
        <div className="grid grid-cols-2 gap-3">
          <Field label="اسم المجمع (اسم العميل)"><Input value={s.clinicName || ''} onChange={set('clinicName')} /></Field>
          <Field label="الاسم المختصر"><Input value={s.brand || ''} onChange={set('brand')} /></Field>
          <Field label="الشعار النصي"><Input value={s.tagline || ''} onChange={set('tagline')} /></Field>
          <Field label="الهاتف"><Input value={s.phone || ''} onChange={set('phone')} dir="ltr" /></Field>
          <Field label="البريد"><Input value={s.email || ''} onChange={set('email')} dir="ltr" /></Field>
        </div>
        <Field label="العنوان"><Input value={s.address || ''} onChange={set('address')} /></Field>
      </Card>

      <Card className="p-4 space-y-3">
        <h3 className="font-bold text-primary flex items-center gap-2"><Landmark size={16} /> المالية والدولة</h3>
        <div className="grid grid-cols-3 gap-3">
          <Field label="الدولة (قواعد الرواتب)">
            <Select value={s.country || 'SA'} onChange={set('country')}>
              <option value="SA">المملكة العربية السعودية</option>
              <option value="EG">مصر</option>
            </Select>
          </Field>
          <Field label="العملة">
            <Select value={s.currency || 'ر.س'} onChange={set('currency')}>
              <option>ر.س</option>
              <option>ج.م</option>
              <option>$</option>
            </Select>
          </Field>
          <Field label="ضريبة القيمة المضافة %"><Input type="number" min="0" max="30" value={s.vatRate ?? 15} onChange={setNum('vatRate')} dir="ltr" /></Field>
        </div>
        <p className="text-[11px] text-primary/60 leading-relaxed bg-primary/4 rounded-xl px-3 py-2">{COUNTRY_INFO[s.country || 'SA']}</p>
        <p className="text-[11px] text-primary/40">تغيير الدولة أو الضريبة يطبق على العمليات الجديدة (الفواتير الجديدة وأول مسير مرتبات قادم) ولا يعيد حساب السجلات السابقة.</p>
      </Card>

      <Card className="p-4 space-y-3">
        <h3 className="font-bold text-primary flex items-center gap-2"><Blocks size={16} /> تفعيل الوحدات</h3>
        <p className="text-[11px] text-primary/50">إيقاف وحدة يخفيها من لوحة كل الموظفين فور الحفظ وإعادة الدخول.</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {Object.entries(MODULE_LABELS).map(([k, label]) => (
            <label key={k} className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 cursor-pointer transition ${s.modules?.[k] !== false ? 'border-primary/25 bg-primary/3' : 'border-primary/10 opacity-60'}`}>
              <span className="text-sm font-semibold">{label}</span>
              <input type="checkbox" checked={s.modules?.[k] !== false} onChange={() => toggleModule(k)} className="w-4 h-4 accent-[#0e5c4f]" />
            </label>
          ))}
        </div>
      </Card>
    </div>
  )
}
