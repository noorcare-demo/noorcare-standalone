// تصدير القوائم والتقارير: Excel (CSV بترميز عربي) و PDF (نافذة طباعة A4)
import { printHtml, esc } from './print'

const cell = (v) => `"${String(v === null || v === undefined ? '' : v).replace(/"/g, '""')}"`

export function exportCsv(filename, headers, rows) {
  const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = /\.csv$/i.test(filename) ? filename : `${filename}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  return true
}

export function exportPdf(title, headers, rows, clinic, meta) {
  const body = `
  <div class="head">
    <div>
      <h1>${esc(clinic.name)}</h1>
      <div class="sub">${esc(clinic.tagline || '')} — ${esc(clinic.phone || '')}</div>
      <div class="sub">${esc(clinic.address || '')}</div>
    </div>
    <div class="doc"><span class="big">${esc(title)}</span>${meta ? esc(meta) : ''}</div>
  </div>
  <table>
    <thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.length
      ? rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')
      : `<tr><td colspan="${headers.length}">لا توجد بيانات</td></tr>`}</tbody>
  </table>
  <div class="foot"><span>${esc(clinic.name)} — ${esc(clinic.phone || '')}</span><span class="demo">بيانات تجريبية لأغراض العرض (محاكاة)</span><span>${rows.length} سطر</span></div>`
  return printHtml(title, body)
}
