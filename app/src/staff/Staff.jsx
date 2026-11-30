import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarDays, Stethoscope, FlaskConical, Receipt, Pill, Users, Wallet,
  CalendarOff, UserRound, Inbox, BarChart3, LogOut, Home, Loader2, Lock, Calculator,
  ShoppingCart, Boxes, Percent, UserCog, Settings as SettingsIcon, Clock3, IdCard,
  Gauge, ShieldCheck, ListOrdered, ScrollText, Fingerprint } from 'lucide-react'
import { auth, db } from '../lib/api'
import { applySettings, moduleOn } from '../lib/settings'
import { CLINIC } from '../data/clinic'
import { useClinic } from '../lib/clinic'
import { setSessionUser } from '../lib/session'
import AppointmentsTab from './tabs/Appointments'
import VisitsTab from './tabs/Visits'
import OrdersTab from './tabs/Orders'
import InvoicesTab from './tabs/Invoices'
import PharmacyTab from './tabs/Pharmacy'
import EmployeesTab from './tabs/Employees'
import PayrollTab from './tabs/Payroll'
import LeavesTab from './tabs/Leaves'
import PatientsTab from './tabs/Patients'
import MessagesTab from './tabs/Messages'
import ReportsTab from './tabs/Reports'
import AccountingTab from './tabs/Accounting'
import PurchasesTab from './tabs/Purchases'
import InventoryTab from './tabs/Inventory'
import CommissionsTab from './tabs/Commissions'
import UsersTab from './tabs/Users'
import SettingsTab from './tabs/Settings'
import AttendanceTab from './tabs/Attendance'
import FingerprintTab from './tabs/Fingerprint'
import MyHRTab from './tabs/MyHR'
import KpisTab from './tabs/Kpis'
import ClaimsTab from './tabs/Claims'
import QueueTab from './tabs/Queue'
import AuditTab from './tabs/Audit'
import RolesTab from './tabs/Roles'

const TABS = [
  { id: 'appointments', label: 'المواعيد', icon: CalendarDays, roles: ['admin', 'reception', 'doctor'], C: AppointmentsTab },
  { id: 'queue', label: 'الجدولة والدور', icon: ListOrdered, roles: ['admin', 'reception', 'doctor'], C: QueueTab },
  { id: 'visits', label: 'الزيارات', icon: Stethoscope, roles: ['admin', 'reception', 'doctor'], C: VisitsTab },
  { id: 'orders', label: 'التحاليل والأشعة', icon: FlaskConical, roles: ['admin', 'doctor'], C: OrdersTab },
  { id: 'invoices', label: 'الفواتير', icon: Receipt, roles: ['admin', 'reception'], C: InvoicesTab },
  { id: 'claims', label: 'التأمين والمطالبات', icon: ShieldCheck, roles: ['admin', 'reception', 'accountant'], C: ClaimsTab },
  { id: 'accounting', label: 'المحاسبة', icon: Calculator, roles: ['admin', 'accountant'], C: AccountingTab },
  { id: 'commissions', label: 'عمولات الأطباء', icon: Percent, roles: ['admin'], C: CommissionsTab },
  { id: 'pharmacy', label: 'الصيدلية', icon: Pill, roles: ['admin'], C: PharmacyTab },
  { id: 'purchases', label: 'المشتريات', icon: ShoppingCart, roles: ['admin', 'accountant'], C: PurchasesTab },
  { id: 'inventory', label: 'المخزون', icon: Boxes, roles: ['admin', 'accountant', 'reception'], C: InventoryTab },
  { id: 'patients', label: 'المرضى', icon: UserRound, roles: ['admin', 'reception', 'doctor'], C: PatientsTab },
  { id: 'employees', label: 'الموظفون', icon: Users, roles: ['admin'], C: EmployeesTab },
  { id: 'fingerprint', label: 'بصمة الحضور', icon: Fingerprint, roles: ['admin', 'reception', 'employee', 'hr', 'accountant'], C: FingerprintTab },
  { id: 'attendance', label: 'المناوبات والحضور', icon: Clock3, roles: ['admin', 'hr'], C: AttendanceTab },
  { id: 'payroll', label: 'المرتبات', icon: Wallet, roles: ['admin'], C: PayrollTab },
  { id: 'leaves', label: 'الإجازات والتذاكر', icon: CalendarOff, roles: ['admin'], C: LeavesTab },
  { id: 'messages', label: 'الرسائل', icon: Inbox, roles: ['admin', 'reception'], C: MessagesTab },
  { id: 'reports', label: 'التقارير', icon: BarChart3, roles: ['admin'], C: ReportsTab },
  { id: 'kpis', label: 'لوحة المؤشرات', icon: Gauge, roles: ['admin', 'accountant'], C: KpisTab },
  { id: 'myhr', label: 'ملفي الوظيفي', icon: IdCard, roles: ['admin', 'doctor', 'reception', 'accountant', 'employee'], C: MyHRTab },
  { id: 'users', label: 'المستخدمون', icon: UserCog, roles: ['admin'], C: UsersTab },
  { id: 'roles', label: 'الأدوار والصلاحيات', icon: ShieldCheck, roles: ['admin'], C: RolesTab },
  { id: 'audit', label: 'سجل التدقيق', icon: ScrollText, roles: ['admin'], C: AuditTab },
  { id: 'settings', label: 'الإعدادات', icon: SettingsIcon, roles: ['admin'], C: SettingsTab },
]

const ROLE_LABEL = { admin: 'مدير النظام', doctor: 'طبيب', reception: 'استقبال', accountant: 'محاسب', employee: 'موظف' }

export default function Staff() {
  const clinicName = useClinic().name
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(true)
  const [tab, setTab] = useState('appointments')

  useEffect(() => {
    auth.me()
      .then(async (r) => {
        try {
          const s = await db.list('settings')
          if (s[0]) applySettings(s[0])
        } catch { /* الإعدادات الافتراضية تكفي */ }
        setUser(r.user)
        setSessionUser(r.user)
      })
      .catch(() => setUser(null))
      .finally(() => setChecking(false))
  }, [])

  if (checking) {
    return <div className="min-h-screen grid place-items-center text-primary"><Loader2 className="animate-spin" size={32} /></div>
  }
  if (!user) return <Login onLogin={(u) => { setSessionUser(u); setUser(u) }} />

  const PAGE_OF_TAB = {
    appointments: 'bookings', queue: 'bookings', visits: 'visits', orders: 'orders', invoices: 'invoices',
    claims: 'claims', accounting: 'journal', commissions: 'commissions', pharmacy: 'pharmacy', purchases: 'purchases',
    inventory: 'moves', patients: 'patients', employees: 'employees', fingerprint: 'attendance', attendance: 'shifts',
    payroll: 'payroll', leaves: 'leaves', messages: 'messages', reports: 'reports', kpis: 'reports',
    myhr: 'myhr', users: 'users', roles: 'roles', audit: 'audit', settings: 'settings',
  }
  const tabs = TABS.filter((t) => {
    if (user.role === 'employee') return t.id === 'myhr'
    if (!moduleOn(t.id)) return false
    if (user.perms) {
      const page = PAGE_OF_TAB[t.id] || t.id
      const set = user.perms[page] || user.perms['*']
      return !!(set && set.view)
    }
    return t.roles.includes(user.role)
  })
  const active = tabs.find((t) => t.id === tab) || tabs[0]
  const ActiveC = active.C

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-primary text-white shadow-lg sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 sm:py-3 flex items-center gap-3">
          <div className="font-display font-bold text-lg">{clinicName}</div>
          <span className="text-white/50 text-xs hidden sm:inline">لوحة الموظفين</span>
          <div className="ms-auto flex items-center gap-2">
            <span className="text-xs bg-white/12 rounded-full px-3 py-1.5">{user.name} · {user.roleName || ROLE_LABEL[user.role] || user.role}</span>
            <Link to="/" className="p-2 rounded-lg hover:bg-white/12" title="الموقع العام"><Home size={17} /></Link>
            <button
              onClick={() => auth.logout().finally(() => setUser(null))}
              className="p-2 rounded-lg hover:bg-white/12" title="تسجيل الخروج">
              <LogOut size={17} />
            </button>
          </div>
        </div>
        <nav className="max-w-7xl mx-auto px-2 pb-2 flex gap-1 overflow-x-auto">
          {tabs.map((t) => {
            const Icon = t.icon
            const on = t.id === active.id
            return (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${on ? 'bg-white text-primary' : 'text-white/75 hover:bg-white/10'}`}>
                <Icon size={14} /> {t.label}
              </button>
            )
          })}
        </nav>
      </header>
      <main className="flex-1 max-w-7xl w-full mx-auto px-2 sm:px-4 py-4 sm:py-6">
        <ActiveC user={user} />
      </main>
    </div>
  )
}

function Login({ onLogin }) {
  const clinicName = useClinic().name
  const [form, setForm] = useState({ username: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const r = await auth.login(form.username.trim().toLowerCase(), form.password)
      onLogin(r.user)
    } catch (err) {
      setError(err.message || 'تعذر تسجيل الدخول')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen grid place-items-center p-4 paper">
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-primary text-white grid place-items-center shadow-xl mb-3"><Lock size={26} /></div>
          <h1 className="font-display font-bold text-2xl text-primary">{clinicName}</h1>
          <p className="text-sm text-primary/60 mt-1">دخول الموظفين</p>
        </div>
        <form onSubmit={submit} className="bg-white rounded-2xl shadow-xl border border-primary/10 p-6 space-y-4">
          <label className="block">
            <span className="block text-xs font-semibold text-primary/70 mb-1">اسم المستخدم</span>
            <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="w-full rounded-xl border border-primary/15 px-3 py-2.5 text-sm outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
              autoComplete="username" dir="ltr" placeholder="admin / doctor / reception" />
          </label>
          <label className="block">
            <span className="block text-xs font-semibold text-primary/70 mb-1">كلمة المرور</span>
            <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full rounded-xl border border-primary/15 px-3 py-2.5 text-sm outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
              autoComplete="current-password" dir="ltr" />
          </label>
          {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
          <button disabled={busy}
            className="w-full py-2.5 rounded-xl bg-primary text-white font-bold text-sm hover:bg-primary/90 transition disabled:opacity-50 inline-flex items-center justify-center gap-2">
            {busy && <Loader2 size={15} className="animate-spin" />} دخول
          </button>
          <p className="text-[11px] text-primary/40 text-center leading-relaxed">
            حسابات تجريبية: admin / doctor / reception / accountant / employee
          </p>
        </form>
        <div className="text-center mt-4">
          <Link to="/" className="text-xs text-primary/60 hover:text-primary font-semibold">← العودة للموقع</Link>
        </div>
      </div>
    </div>
  )
}
