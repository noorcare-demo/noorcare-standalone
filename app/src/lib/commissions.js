// حساب عمولات الأطباء — منطق واحد يستخدمه: شاشة العمولات، تقرير المحاسبة، والمرتبات
// القاعدة لكل طبيب: أساس الحساب + لكل نوع (كشف نقدي / كشف تأمين / إجراءات) نسبة مئوية أو مبلغ ثابت
import { vatPct } from './settings'

export const COMMISSION_TYPES = [
  { id: 'cash', label: 'كشف نقدي' },
  { id: 'ins', label: 'كشف تأمين' },
  { id: 'proc', label: 'إجراءات (تحاليل/أشعة/أدوية)' },
]

export const BASES = [
  { id: 'collected', label: 'المحصل فقط (فواتير مدفوعة)' },
  { id: 'billed', label: 'المفوتر (كل الفواتير)' },
  { id: 'net', label: 'الصافي بعد حصة التأمين' },
]

// توحيد قاعدة قديمة (cashPct/insPct/procPct فقط) إلى الشكل الكامل
export function normalizeRule(r) {
  const mk = (type, legacyPct) => {
    const t = (r.types || {})[type] || {}
    return {
      mode: t.mode === 'fixed' ? 'fixed' : 'pct',
      value: t.value != null ? Number(t.value) : Number(legacyPct) || 0,
    }
  }
  return {
    doctor: r.doctor,
    basis: r.basis || 'collected',
    types: {
      cash: mk('cash', r.cashPct),
      ins: mk('ins', r.insPct),
      proc: mk('proc', r.procPct),
    },
  }
}

// ترجع صفوفاً لكل طبيب: مبالغ الأساس + عدد البنود + المستحق
export function computeCommissions({ invoices = [], visits = [], rules = [], from, to }) {
  const vatDiv = 1 + vatPct() / 100
  const visitById = Object.fromEntries(visits.map((v) => [v.visitId, v]))
  const per = {}
  for (const inv of invoices) {
    if (from && inv.date < from) continue
    if (to && inv.date > to) continue
    const v = inv.visitId ? visitById[inv.visitId] : null
    const doctor = v ? v.doctor : null
    if (!doctor) continue
    const d = per[doctor] || (per[doctor] = {
      gross: 0, count: 0,
      cash: { amt: 0, n: 0 }, ins: { amt: 0, n: 0 }, proc: { amt: 0, n: 0 },
    })
    const paid = inv.status === 'مدفوعة'
    const collected = inv.collected != null ? Number(inv.collected) : (paid ? Number(inv.total) : 0)
    const insurerShare = Number(inv.insurerShare) || 0
    // قيمة الفاتورة الداخلة في الأساس حسب نوع الفاتورة
    const factor = inv.total ? collected / Number(inv.total) : 0
    d.gross += Number(inv.total) || 0
    d.count += 1
    for (const l of inv.lines || []) {
      const lineNet = ((Number(l.qty) || 1) * (Number(l.price) || 0)) / vatDiv
      const kind = String(l.label).startsWith('كشف') ? (inv.kind === 'تأمين' ? 'ins' : 'cash') : 'proc'
      const bucket = d[kind]
      // الأساس: نقدي/تأمين/إجراءات من صافي السطر، معدّلاً حسب حالة الفاتورة
      const rule = normalizeRule(rules.find((x) => x.doctor === doctor) || { doctor })
      let base = lineNet
      if (rule.basis === 'collected' && !paid) base = 0
      if (rule.basis === 'net') {
        // الصافي بعد حصة التأمين: فقط الجزء المسدد من المريض
        if (!paid) base = 0
        else if (insurerShare > 0 && inv.total) base = lineNet * ((Number(inv.total) - insurerShare) / Number(inv.total))
      }
      bucket.amt += base
      bucket.n += 1
    }
  }
  const rows = rules.map((raw) => {
    const rule = normalizeRule(raw)
    const d = per[rule.doctor] || { gross: 0, count: 0, cash: { amt: 0, n: 0 }, ins: { amt: 0, n: 0 }, proc: { amt: 0, n: 0 } }
    const amountFor = (bucket, t) => (rule.types[t].mode === 'fixed' ? bucket.n * rule.types[t].value : bucket.amt * rule.types[t].value / 100)
    const cashDue = amountFor(d.cash, 'cash')
    const insDue = amountFor(d.ins, 'ins')
    const procDue = amountFor(d.proc, 'proc')
    return {
      doctor: rule.doctor, basis: rule.basis, rule,
      gross: d.gross, count: d.count,
      cash: { ...d.cash, due: cashDue }, ins: { ...d.ins, due: insDue }, proc: { ...d.proc, due: procDue },
      due: Math.round(cashDue + insDue + procDue),
    }
  })
  const total = rows.reduce((s, r) => s + r.due, 0)
  return { rows, total }
}
