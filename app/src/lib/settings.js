// إعدادات عامة تُحمّل من الخادم (عملة، ضريبة، دولة، وحدات) — تُطبق على العرض فور وصولها
let S = { currency: 'ر.س', vatRate: 15, country: 'SA', modules: null }

export function applySettings(s) {
  if (!s) return
  S = { ...S, ...s }
}

export function getSettings() { return S }

export function fmtMoney(n) { return `${Number(n || 0).toLocaleString('en-US')} ${S.currency || 'ر.س'}` }

export function vatPct() { return Number(S.vatRate) || 0 }

export function moduleOn(id) { return !S.modules || S.modules[id] !== false }
