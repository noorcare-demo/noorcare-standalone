import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { createPortal } from 'react-dom'
import {
  Menu, X, Phone, Clock, CalendarCheck, MapPin, Mail, MoonStar, ArrowLeft,
} from 'lucide-react'
import { CLINIC, NAV } from '../data/clinic'
import { applySettings } from '../lib/settings'
import { useClinic } from '../lib/clinic'

function ScrollReset({ scrollRef }) {
  const { pathname } = useLocation()
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [pathname, scrollRef])
  return null
}

function Logo({ dark = false }) {
  const c = useClinic()
  return (
    <Link to="/" className="flex items-center gap-3 group">
      <span className="relative grid place-items-center w-11 h-11 rounded-2xl bg-primary text-[rgb(var(--color-bg))] shadow-[0_8px_20px_-10px_rgba(14,92,79,0.8)]">
        <MoonStar size={22} strokeWidth={1.8} />
        <span className="absolute -top-1 -left-1 w-3 h-3 rounded-full bg-secondary" />
      </span>
      <span className="leading-tight">
        <span className={`block font-display font-bold text-lg ${dark ? 'text-[rgb(var(--color-bg))]' : 'text-primary'}`}>
          {c.brand}
        </span>
        <span className={`block text-[11px] tracking-wide ${dark ? 'text-[rgb(var(--color-bg))]/60' : 'text-[#15302b]/55'}`}>
          {c.name}
        </span>
      </span>
    </Link>
  )
}

export default function SiteLayout() {
  const c = useClinic()
  const scrollRef = useRef(null)
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()

  useEffect(() => { setOpen(false) }, [pathname])
  useEffect(() => {
    fetch('/api/public').then((r) => (r.ok ? r.json() : null)).then((s) => s && applySettings(s)).catch(() => {})
  }, [])
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  const drawer = open ? createPortal(
    <div className="fixed inset-0 z-50" style={{ height: 'var(--visual-height, 100dvh)' }}>
      <div className="absolute inset-0 bg-[#06231E]/50 backdrop-blur-sm" onClick={() => setOpen(false)} />
      <div className="absolute inset-y-0 right-0 w-[82%] max-w-xs bg-[rgb(var(--color-bg))] shadow-2xl flex flex-col pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-primary/10">
          <Logo />
          <button onClick={() => setOpen(false)} aria-label="إغلاق"
            className="w-10 h-10 grid place-items-center rounded-full bg-primary/5 text-primary">
            <X size={20} />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'}
              className={({ isActive }) => `flex items-center justify-between px-4 py-3.5 rounded-2xl mb-1 font-medium ${isActive ? 'bg-primary text-[rgb(var(--color-bg))]' : 'text-[#15302b]/80 hover:bg-primary/5'}`}>
              {item.label}
              <ArrowLeft size={16} className="opacity-50" />
            </NavLink>
          ))}
        </nav>
        <div className="p-4 border-t border-primary/10 space-y-3">
          <Link to="/book" className="flex items-center justify-center gap-2 w-full py-3.5 rounded-2xl bg-secondary text-[#2a2107] font-display font-bold">
            <CalendarCheck size={18} /> احجز موعد
          </Link>
          <a href={`tel:${CLINIC.phoneHref}`} className="flex items-center justify-center gap-2 text-sm text-primary font-medium">
            <Phone size={15} /> {CLINIC.phone}
          </a>
        </div>
      </div>
    </div>,
    document.getElementById('app-shell'),
  ) : null

  return (
    <div className="h-full flex flex-col">
      <header className="shrink-0 z-30 bg-[rgb(var(--color-bg))]/92 backdrop-blur border-b border-primary/10 pt-[env(safe-area-inset-top,0px)]">
        <div className="hidden md:block bg-primary text-[rgb(var(--color-bg))]">
          <div className="max-w-7xl mx-auto px-6 lg:px-8 py-2 flex items-center justify-between text-[12.5px]">
            <div className="flex items-center gap-6 opacity-90">
              <span className="flex items-center gap-1.5"><Clock size={14} /> السبت – الخميس 9 ص – 6 م</span>
              <span className="flex items-center gap-1.5"><MapPin size={14} /> {CLINIC.address}</span>
            </div>
            <div className="flex items-center gap-6 opacity-90">
              <a href={`mailto:${CLINIC.email}`} className="flex items-center gap-1.5 hover:opacity-70"><Mail size={14} /> {CLINIC.email}</a>
              <a href={`tel:${CLINIC.phoneHref}`} className="flex items-center gap-1.5 hover:opacity-70" dir="ltr"><Phone size={14} /> {CLINIC.phone}</a>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 md:px-6 lg:px-8 py-3 flex items-center justify-between gap-4">
          <Logo />
          <nav className="hidden md:flex items-center gap-1">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/'}
                className={({ isActive }) => `px-3.5 py-2 rounded-full text-sm font-medium transition-colors ${isActive ? 'bg-primary/10 text-primary' : 'text-[#15302b]/70 hover:text-primary hover:bg-primary/5'}`}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/book"
              className="hidden sm:flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-[rgb(var(--color-bg))] text-sm font-display font-semibold hover:bg-[#0b4a40] transition-colors">
              <CalendarCheck size={16} /> احجز موعد
            </Link>
            <button onClick={() => setOpen(true)} aria-label="القائمة"
              className="md:hidden w-11 h-11 grid place-items-center rounded-full bg-primary/8 text-primary">
              <Menu size={22} />
            </button>
          </div>
        </div>
      </header>

      <main ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto">
        <ScrollReset scrollRef={scrollRef} />
        <Outlet />
        <Footer />
      </main>
      {drawer}
    </div>
  )
}

function Footer() {
  const c = useClinic()
  return (
    <footer className="bg-[#08261F] text-[rgb(var(--color-bg))] mt-20">
      <div className="max-w-7xl mx-auto px-5 md:px-8 py-12 grid gap-10 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo dark />
          <p className="mt-4 text-sm leading-relaxed text-[rgb(var(--color-bg))]/65 max-w-sm">
            مجمع طبي متكامل يضم تسع عيادات تخصصية ومعملًا وأشعة، لرعاية أسرتك في مكان واحد بمواعيد تحترم وقتك.
          </p>
          <Link to="/book" className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 rounded-full bg-secondary text-[#2a2107] text-sm font-display font-bold">
            <CalendarCheck size={16} /> احجز موعدك الآن
          </Link>
        </div>
        <div>
          <h4 className="font-display font-bold mb-4 text-[rgb(var(--color-bg))]">روابط سريعة</h4>
          <ul className="space-y-2.5 text-sm text-[rgb(var(--color-bg))]/65">
            {NAV.map((n) => (
              <li key={n.to}><Link to={n.to} className="hover:text-secondary transition-colors">{n.label}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="font-display font-bold mb-4">مواعيد العمل</h4>
          <ul className="space-y-2 text-sm text-[rgb(var(--color-bg))]/65">
            {CLINIC.hours.map((h) => (
              <li key={h.label} className="flex justify-between gap-3">
                <span className="text-[rgb(var(--color-bg))]/45">{h.label}</span>
                <span>{h.value}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 space-y-2 text-sm text-[rgb(var(--color-bg))]/65">
            <a href={`tel:${c.phoneHref}`} className="flex items-center gap-2 hover:text-secondary" dir="ltr"><Phone size={14} /> {c.phone}</a>
            <a href={`mailto:${c.email}`} className="flex items-center gap-2 hover:text-secondary"><Mail size={14} /> {c.email}</a>
            <p className="flex items-center gap-2"><MapPin size={14} /> {c.address}</p>
          </div>
        </div>
      </div>
      <div className="border-t border-[rgb(var(--color-bg))]/10">
        <div className="max-w-7xl mx-auto px-5 md:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[rgb(var(--color-bg))]/45">
          <p>© ٢٠٢٦ {c.name} — جميع الحقوق محفوظة.</p>
          <div className="flex items-center gap-5">
            <span>بيانات تجريبية لأغراض العرض</span>
            <Link to="/staff" className="hover:text-secondary transition-colors">دخول الإدارة</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
