// اسم المجمع وبياناته كما يراها المستخدم — تُقرأ من إعدادات الإدارة وتُحدَّث فوراً عند الحفظ
import { useEffect, useState } from 'react'
import { CLINIC } from '../data/clinic'
import { onSettings } from './settings'

let V = { ...CLINIC }

function pick(v, fallback) {
  return v === undefined || v === null || String(v).trim() === '' ? fallback : v
}

function merge(s) {
  const phone = pick(s.phone, V.phone)
  V = {
    ...V,
    name: pick(s.clinicName, V.name),
    brand: pick(s.brand, V.brand),
    tagline: pick(s.tagline, V.tagline),
    phone,
    phoneHref: String(phone).replace(/[^\d+]/g, ''),
    email: pick(s.email, V.email),
    address: pick(s.address, V.address),
  }
  if (typeof document !== 'undefined' && V.name) document.title = V.name
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('clinic-settings'))
}

onSettings(merge)

export function clinic() { return V }

export function useClinic() {
  const [v, setV] = useState(V)
  useEffect(() => {
    const h = () => setV(clinic())
    window.addEventListener('clinic-settings', h)
    return () => window.removeEventListener('clinic-settings', h)
  }, [])
  return v
}
