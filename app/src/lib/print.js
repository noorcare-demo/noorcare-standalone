// طباعة موحّدة: تفتح نافذة طباعة مستقلة بنفس الشكل على الكمبيوتر والجوال
// (الطباعة القديمة كانت تستخدم window.print() مع CSS يخفي كل شيء إلا #print-area فكانت تطلع بيضاء)

import QRCode from 'qrcode'

export const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

const CSS = `
  *{box-sizing:border-box}
  html,body{width:100%;max-width:100%;overflow-x:hidden}
  body{font-family:'Segoe UI',Tahoma,'Noto Naskh Arabic',sans-serif;margin:0;padding:18px 20px;color:#15302b;line-height:1.7;background:#fff;overflow-wrap:anywhere}
  .head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;border-bottom:3px double #0e5c4f;padding-bottom:10px;margin-bottom:14px;gap:12px}
  .head>div{min-width:0;flex:1 1 220px}
  .head h1{color:#0e5c4f;font-size:20px;margin:0}
  .head .sub{color:#777;font-size:12px;margin-top:2px}
  .doc{text-align:left;font-size:12px;color:#0e5c4f;font-weight:700}
  .doc .big{font-size:16px;display:block}
  .muted{color:#777;font-size:12px}
  table{width:100%;max-width:100%;table-layout:fixed;border-collapse:collapse;margin:8px 0 12px;font-size:13px}
  td,th{overflow-wrap:anywhere;word-break:break-word}
  th{background:#f2f7f5;color:#0e5c4f;text-align:right;padding:6px;border-bottom:1px solid #d8e4df;font-size:12px}
  td{padding:6px;border-bottom:1px solid #eee;vertical-align:top}
  .num{font-variant-numeric:tabular-nums}
  .totals{margin-top:6px;border-top:1px solid #d8e4df;padding-top:8px;font-size:13px}
  .totals div{display:flex;justify-content:space-between;gap:10px;padding:2px 0}
  .totals .grand{font-weight:800;color:#0e5c4f;font-size:15px;border-top:1px solid #0e5c4f;margin-top:4px;padding-top:6px}
  .box{border:1px solid #d8e4df;border-radius:8px;padding:10px;margin:8px 0;font-size:13px;background:#fafcfb}
  .qr{display:flex;gap:12px;align-items:center}
  .qr img{width:92px;height:92px}
  .foot{margin-top:26px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;font-size:12px;color:#777;border-top:1px dashed #ccc;padding-top:10px;gap:12px}
  .sig{border-top:1px solid #999;padding-top:6px;width:180px;text-align:center;color:#555}
  .badge{display:inline-block;border:1px solid #0e5c4f;color:#0e5c4f;border-radius:999px;padding:1px 10px;font-size:11px;font-weight:700}
  .demo{color:#b45309;font-size:11px;font-weight:700}
  @page{size:A4;margin:12mm}
  @media print{ body{padding:0} .noprint{display:none} }
`

export function printHtml(title, body) {
  const w = window.open('', '_blank', 'width=820,height=1000')
  if (!w) { alert('المتصفح منع فتح نافذة الطباعة — اسمح بالنوافذ المنبثقة لهذا الموقع ثم حاول مرة أخرى'); return false }
  w.document.open()
  w.document.write(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}<script>window.onload=function(){setTimeout(function(){window.focus();window.print()},200)}<\/script></body></html>`)
  w.document.close()
  return true
}

function header(clinic, docLabel, docNo, date) {
  return `<div class="head">
    <div>
      <h1>${esc(clinic.name)}</h1>
      <div class="sub">${esc(clinic.tagline || '')} — ${esc(clinic.phone || '')}</div>
      <div class="sub">${esc(clinic.address || '')}</div>
    </div>
    <div class="doc"><span class="big">${esc(docLabel)}</span>${docNo ? 'رقم: ' + esc(docNo) : ''}${date ? '<br>التاريخ: ' + esc(date) : ''}</div>
  </div>`
}

const footer = (clinic) => `<div class="foot"><span>${esc(clinic.name)} — ${esc(clinic.phone || '')}</span><span class="demo">بيانات تجريبية لأغراض العرض (محاكاة)</span><span class="sig">التوقيع / الختم</span></div>`

export function printInvoice(inv, qrSrc, clinic) {
  const lines = (inv.lines || []).map((l) => `<tr>
      <td>${esc(l.label)}</td>
      <td class="num">${esc(l.qty)}</td>
      <td class="num">${Number(l.price || 0).toLocaleString('en-US')}</td>
      <td class="num">${(Number(l.qty || 0) * Number(l.price || 0)).toLocaleString('en-US')}</td>
    </tr>`).join('')
  const cov = Number(inv.coveragePct) || 80
  const insurerShare = Number(inv.insurerShare) || Math.round(Number(inv.total || 0) * cov / 100)
  const patientShare = Number(inv.patientShare) || (Number(inv.total || 0) - insurerShare)
  const ins = inv.insurer && inv.insurer !== 'نقدي'
  const body = `
  ${header(clinic, inv.status === 'مدفوعة' ? 'إيصال سداد' : 'فاتورة ضريبية', inv.id, inv.date)}
  <div class="box">
    <b>${esc(inv.patientName)}</b> — رقم الملف: <span class="num">${esc(inv.mrn)}</span>
    ${inv.visitId ? `<br>الزيارة: <span class="num">${esc(inv.visitId)}</span>` : '<br>فاتورة مباشرة بدون زيارة'}
    <br>نوع الدفع: ${esc(inv.kind)}${ins ? ' — ' + esc(inv.insurer) : ''}
    ${inv.status === 'مدفوعة' ? `<br>طريقة السداد: ${inv.payMethod === 'بنكي' ? 'بطاقة بنكية (شبكة)' : 'نقدي'}${inv.payMethod === 'بنكي' && inv.cardLast4 ? ' — ****' + esc(inv.cardLast4) : ''}` : ''}
  </div>
  <table>
    <thead><tr><th>البيان</th><th>الكمية</th><th>السعر</th><th>القيمة</th></tr></thead>
    <tbody>${lines || '<tr><td colspan="4">—</td></tr>'}</tbody>
  </table>
  <div class="totals">
    <div><span>الإجمالي قبل الضريبة</span><span class="num">${Number(inv.subtotal || 0).toLocaleString('en-US')}</span></div>
    <div><span>ضريبة القيمة المضافة</span><span class="num">${Number(inv.vat || 0).toLocaleString('en-US')}</span></div>
    <div class="grand"><span>الإجمالي المستحق</span><span class="num">${Number(inv.total || 0).toLocaleString('en-US')}</span></div>
    ${ins ? `<div><span>حصة شركة التأمين (${esc(inv.insurer)} ${cov}%)</span><span class="num">${insurerShare.toLocaleString('en-US')}</span></div>
    <div><span>حصة المريض</span><span class="num">${patientShare.toLocaleString('en-US')}</span></div>` : ''}
  </div>
  ${qrSrc ? `<div class="box qr"><img src="${qrSrc}" alt="QR"><div><b>فاتورة ضريبية إلكترونية (محاكاة)</b><br><span class="muted">رمز الاستجابة السريعة وفق متطلبات هيئة الزكاة والضريبة والجمارك — عرض تجريبي.</span></div></div>` : ''}
  <div style="margin-top:8px"><span class="badge">${esc(inv.status)}</span></div>
  ${footer(clinic)}`
  return printHtml(`فاتورة ${inv.id}`, body)
}

export function printStatement(patient, invoices, clinic) {
  const rows = (invoices || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date))).map((i) => `<tr>
      <td class="num">${esc(i.id)}</td><td>${esc(i.date)}</td><td>${esc(i.kind)}${i.insurer ? ' — ' + esc(i.insurer) : ''}</td>
      <td class="num">${Number(i.total || 0).toLocaleString('en-US')}</td>
      <td>${esc(i.status)}</td>
    </tr>`).join('')
  const total = (invoices || []).reduce((s, i) => s + Number(i.total || 0), 0)
  const paid = (invoices || []).filter((i) => i.status === 'مدفوعة').reduce((s, i) => s + Number(i.total || 0), 0)
  const body = `
  ${header(clinic, 'كشف حساب مريض', patient.mrn, new Date().toISOString().slice(0, 10))}
  <div class="box">
    <b>${esc(patient.name)}</b> — رقم الملف: <span class="num">${esc(patient.mrn)}</span><br>
    الجوال: <span class="num">${esc(patient.phone || '—')}</span>${patient.nationalId ? ' — الهوية: <span class="num">' + esc(patient.nationalId) + '</span>' : ''}<br>
    التأمين: ${esc(patient.insurer || 'نقدي')}
  </div>
  <table>
    <thead><tr><th>الفاتورة</th><th>التاريخ</th><th>النوع</th><th>الإجمالي</th><th>الحالة</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="5">لا توجد فواتير</td></tr>'}</tbody>
  </table>
  <div class="totals">
    <div><span>عدد الفواتير</span><span class="num">${(invoices || []).length}</span></div>
    <div><span>إجمالي الفواتير</span><span class="num">${total.toLocaleString('en-US')}</span></div>
    <div><span>المحصل</span><span class="num">${paid.toLocaleString('en-US')}</span></div>
    <div class="grand"><span>المتبقي</span><span class="num">${(total - paid).toLocaleString('en-US')}</span></div>
  </div>
  ${footer(clinic)}`
  return printHtml(`كشف حساب ${patient.name}`, body)
}

export function printPatientSummary(patient, { visits = [], orders = [], invoices = [] }, clinic) {
  const vRows = visits.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 20).map((v) => `<tr>
      <td>${esc(v.date)}</td><td>${esc(v.doctor)}</td><td>${esc(v.specialty)}</td><td>${esc(v.diagnosis || '—')}</td><td>${esc(v.prescription || '—')}</td>
    </tr>`).join('')
  const oRows = orders.slice(0, 20).map((o) => `<tr><td class="num">${esc(o.orderNo)}</td><td>${esc(o.type)}</td><td>${esc(o.test)}</td><td>${esc(o.status)}</td><td>${esc(o.result || '—')}</td></tr>`).join('')
  const body = `
  ${header(clinic, 'ملخص ملف مريض', patient.mrn, new Date().toISOString().slice(0, 10))}
  <div class="box">
    <b>${esc(patient.name)}</b><br>
    رقم الملف: <span class="num">${esc(patient.mrn)}</span> — الجوال: <span class="num">${esc(patient.phone || '—')}</span><br>
    ${patient.nationalId ? 'الهوية: <span class="num">' + esc(patient.nationalId) + '</span> — ' : ''}${esc(patient.gender || '')}${patient.age !== null && patient.age !== undefined && patient.age !== '' ? ' · ' + esc(patient.age) + ' سنة' : ''}<br>
    التأمين: ${esc(patient.insurer || 'نقدي')}${patient.notes ? '<br>ملاحظات: ' + esc(patient.notes) : ''}
  </div>
  <h3 style="color:#0e5c4f;font-size:14px;margin:12px 0 4px">الزيارات</h3>
  <table><thead><tr><th>التاريخ</th><th>الطبيب</th><th>التخصص</th><th>التشخيص</th><th>العلاج</th></tr></thead><tbody>${vRows || '<tr><td colspan="5">لا توجد زيارات</td></tr>'}</tbody></table>
  <h3 style="color:#0e5c4f;font-size:14px;margin:12px 0 4px">التحاليل والأشعة</h3>
  <table><thead><tr><th>الطلب</th><th>النوع</th><th>الفحص</th><th>الحالة</th><th>النتيجة</th></tr></thead><tbody>${oRows || '<tr><td colspan="5">لا توجد طلبات</td></tr>'}</tbody></table>
  <h3 style="color:#0e5c4f;font-size:14px;margin:12px 0 4px">الفواتير</h3>
  <div class="muted">${invoices.length} فاتورة — إجمالي ${invoices.reduce((s, i) => s + Number(i.total || 0), 0).toLocaleString('en-US')}</div>
  ${footer(clinic)}`
  return printHtml(`ملف ${patient.name}`, body)
}

// رمز QR على نمط فاتورة الزكاة والضريبة (محاكاة) — يُولَّد تلقائياً عند الطباعة
export function zatcaPayload({ seller, vatNo, ts, total, vat }) {
  const enc = (tag, val) => { const b = new TextEncoder().encode(String(val)); return [tag, b.length, ...b] }
  const bytes = new Uint8Array([...enc(1, seller), ...enc(2, vatNo), ...enc(3, ts), ...enc(4, total), ...enc(5, vat)])
  let bin = ''
  bytes.forEach((b) => { bin += String.fromCharCode(b) })
  return btoa(bin)
}

export async function printInvoiceWithQR(inv, clinic, vatNo) {
  let qr = ''
  try {
    const ts = new Date(inv.paidAt || inv.date || Date.now()).toISOString()
    const payload = zatcaPayload({ seller: clinic.name, vatNo, ts, total: Number(inv.total || 0).toFixed(2), vat: Number(inv.vat || 0).toFixed(2) })
    qr = await QRCode.toDataURL(payload, { width: 240, margin: 1, color: { dark: '#15302b' } })
  } catch (e) { qr = '' }
  return printInvoice(inv, qr, clinic)
}
