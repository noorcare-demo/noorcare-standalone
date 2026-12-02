#!/usr/bin/env node
/**
 * مجمع النور الطبي — خادم مستقل بدون أي اعتماد خارجي (Node 18+ فقط).
 * Serves the built frontend from app/dist and a small JSON REST API.
 * Data lives in data/db.json (created from data/seed on first run).
 */
'use strict'

const http = require('http')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const ROOT = path.join(__dirname, '..')
const DATA_DIR = path.join(ROOT, 'data')
const DB_FILE = path.join(DATA_DIR, 'db.json')
const SEED_DIR = path.join(DATA_DIR, 'seed')
const DIST_DIR = path.join(ROOT, 'app', 'dist')
const PORT = Number(process.env.PORT || 8080)
const HOST = process.env.HOST || '0.0.0.0'

// ---------------------------------------------------------------- data store
const COLLECTIONS = ['patients', 'visits', 'orders', 'pharmacy', 'payroll', 'leaves',
  'employees', 'insurers', 'messages', 'bookings', 'invoices', 'accounts', 'journal', 'expenses',
  'suppliers', 'purchases', 'locations', 'moves',
  'settings', 'users', 'commissions', 'tickets', 'attendance', 'shifts', 'claims', 'audit', 'docschedule', 'notifications', 'attlog', 'roles']

let db = null

function loadDb() {
  if (fs.existsSync(DB_FILE)) {
    db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))
  } else {
    db = {}
    for (const c of COLLECTIONS) {
      const f = path.join(SEED_DIR, `${c}.json`)
      db[c] = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : []
    }
    db.users = seedUsers()
    db.sessions = {}
    saveDb()
    console.log('[db] seeded from data/seed into data/db.json')
  }
  if (!db.users) db.users = seedUsers()
  if (!db.sessions) db.sessions = {}
  if (!db.portalSessions) db.portalSessions = {}
  if (!db.audit) db.audit = []
  if (!db.claims) db.claims = []
  ensureRoles()
  if (!db.docschedule) db.docschedule = []
  if (!db.users.some((u) => u.username === 'accountant')) {
    db.users.push(seedUsers().find((u) => u.username === 'accountant'))
  }
  ensureAccounting()
}

let saveTimer = null
function saveDb() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    const tmp = DB_FILE + '.tmp'
    fs.writeFileSync(tmp, JSON.stringify(db, null, 1))
    fs.renameSync(tmp, DB_FILE)
  }, 150)
}

// ------------------------------------------------------------------- helpers
function hashPassword(pw, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(String(pw), salt, 32).toString('hex')
  return { salt, hash }
}

function seedUsers() {
  const mk = (username, password, role, name, empId) => {
    const { salt, hash } = hashPassword(password)
    return { username, salt, hash, role, name, empId: empId || null, active: true }
  }
  return [
    mk('admin', process.env.ADMIN_PASSWORD || 'admin123', 'admin', 'ماجد الرشيدي', 'EMP-012'),
    mk('doctor', process.env.DOCTOR_PASSWORD || 'doctor123', 'doctor', 'د. محمد العتيبي', 'EMP-001'),
    mk('reception', process.env.RECEPTION_PASSWORD || 'reception123', 'reception', 'عبدالله الشهراني', 'EMP-018'),
    mk('accountant', process.env.ACCOUNTANT_PASSWORD || 'accountant123', 'accountant', 'كوثر السبيعي', 'EMP-019'),
    mk('employee', process.env.EMPLOYEE_PASSWORD || 'employee123', 'employee', 'مروة الأنصاري', 'EMP-014'),
    mk('hr', process.env.HR_PASSWORD || 'hr123', 'hr', 'نورة القحطاني', 'EMP-012'),
    mk('viewer', process.env.VIEWER_PASSWORD || 'viewer123', 'viewer', 'مشاهد تجريبي', null),
  ]
}

function verify(user, password) {
  const h = crypto.scryptSync(String(password), user.salt, 32)
  const expected = Buffer.from(user.hash, 'hex')
  return h.length === expected.length && crypto.timingSafeEqual(h, expected)
}

function newToken() { return crypto.randomBytes(24).toString('hex') }

function publicUser(u) {
  const role = db.roles && db.roles.find((r) => r.id === u.role)
  return { username: u.username, role: u.role, roleName: role ? role.name : u.role, name: u.name, empId: u.empId || null, perms: rolePerms(u.role) }
}
function publicUserFull(u) {
  return {
    username: u.username, role: u.role, name: u.name, active: u.active !== false,
    empId: u.empId || null, inviteStatus: u.inviteStatus || null, invitedAt: u.invitedAt || null,
    createdAt: u.createdAt || null,
  }
}

// id generators --------------------------------------------------------
function nextId(rows, field, prefix, width) {
  let max = 0
  for (const r of rows) {
    const m = String(r[field] || '').match(/(\d+)$/)
    if (m) max = Math.max(max, parseInt(m[1], 10))
  }
  return prefix + String(max + 1).padStart(width, '0')
}

const ID_RULES = {
  patients: ['mrn', 'MRN-', 4], visits: ['visitId', 'VS-', 4], orders: ['orderNo', null, 4],
  bookings: ['ref', 'BK-', 4], invoices: ['id', 'INV-', 4], leaves: ['leaveId', 'LV-', 3],
  payroll: ['payslipId', 'PS-', 3], employees: ['empId', 'EMP-', 3], pharmacy: ['sku', 'PH-', 3],
  messages: ['id', 'MSG-', 4], journal: ['id', 'JE-', 4], expenses: ['id', 'EXP-', 4],
  notifications: ['id', 'NOT-', 4],
  accounts: ['code', 'A', 4],
  suppliers: ['supId', 'SUP-', 3], purchases: ['poId', 'PO-', 4],
  locations: ['locId', 'LOC-', 2], moves: ['mvId', 'MV-', 5],
  tickets: ['ticketId', 'TK-', 3], attendance: ['id', 'AT-', 5], attlog: ['id', 'PCH-', 4], shifts: ['shiftId', 'SH-', 2],
  claims: ['claimId', 'CLM-', 3], docschedule: ['id', 'DS-', 2],
}

function assignId(collection, row) {
  const rule = ID_RULES[collection]
  if (!rule) { row.id = row.id || crypto.randomUUID(); return }
  const [field, prefix, width] = rule
  if (row[field]) return
  if (collection === 'orders') {
    const prefix = row.type === 'أشعة' ? 'RAD-' : 'LAB-'
    row.orderNo = nextId(db.orders.filter((o) => String(o.orderNo).startsWith(prefix)), 'orderNo', prefix, 4)
    return
  }
  row[field] = nextId(db[collection], field, prefix, width)
}

function rowId(collection, row) {
  if (collection === 'users') return row.username
  if (collection === 'commissions') return row.doctor
  const rule = ID_RULES[collection]
  return rule ? row[rule[0]] : row.id
}

// ------------------------------------------------------------- permissions
// role -> {collection: 'rw' | 'r'}; missing collection = no access
const ACL = {
  admin: { '*': 'rw' },
  reception: {
    patients: 'rw', bookings: 'rw', visits: 'rw', invoices: 'rw',
    messages: 'r', orders: 'r', insurers: 'r', pharmacy: 'r', employees: 'r',
    moves: 'r', locations: 'r', settings: 'r', claims: 'rw', docschedule: 'r', notifications: 'r', attlog: 'r',
  },
  doctor: {
    visits: 'rw', orders: 'rw', patients: 'r', bookings: 'r', invoices: 'r',
    insurers: 'r', pharmacy: 'r', settings: 'r', claims: 'r', docschedule: 'r', notifications: 'r',
    employees: 'r', leaves: 'r', tickets: 'r', payroll: 'r', commissions: 'r', attendance: 'r', attlog: 'r',
  },
  accountant: {
    accounts: 'r', journal: 'r', expenses: 'rw', invoices: 'r', payroll: 'r',
    employees: 'r', patients: 'r', visits: 'r', orders: 'r', insurers: 'r',
    purchases: 'rw', suppliers: 'rw', moves: 'r', locations: 'r', pharmacy: 'r',
    settings: 'r', claims: 'rw', docschedule: 'r', notifications: 'r', attlog: 'r',
  },
  employee: {
    settings: 'r', employees: 'r', leaves: 'rw', tickets: 'rw',
    payroll: 'r', attendance: 'r', commissions: 'r', attlog: 'r',
  },
  hr: {
    employees: 'r', attendance: 'r', attlog: 'r', shifts: 'rw', leaves: 'r',
    payroll: 'r', settings: 'r', notifications: 'r', docschedule: 'r',
  },
}

function can(user, collection, write, action) {
  if (!user) return false
  const act = action || (write ? 'edit' : 'view')
  if (hasPerm(user.role, collection, act)) return true
  if (!Array.isArray(db.roles) || !db.roles.length) {
    const acl = ACL[user.role] || {}
    const level = acl[collection] || acl['*']
    if (!level) return false
    return write ? level === 'rw' : true
  }
  return false
}

// actions only admin/reception/doctor may call, with their own checks
const ACTION_ROLES = {
  'booking-arrive': ['admin', 'reception'],
  'dispense': ['admin', 'reception'],
  'payroll-run': ['admin'],
  'order-advance': ['admin', 'doctor'],
  'invoice-from-visit': ['admin', 'reception'],
  'invoice-direct': ['admin', 'reception'],
  'pay-invoice': ['admin', 'reception', 'accountant'],
  'invoice-allocate': ['admin', 'reception', 'accountant'],
  'nphies-eligibility': ['admin', 'reception', 'accountant'],
  'claim-submit-nphies': ['admin', 'reception', 'accountant'],
  'claim-insurer-decision': ['admin', 'reception', 'accountant'],
  'claim-remittance': ['admin', 'reception', 'accountant'],
  'fingerprint-punch': ['admin', 'reception', 'accountant', 'employee', 'doctor', 'hr'],
  'po-send': ['admin', 'accountant'],
  'po-receive': ['admin', 'accountant'],
  'po-bill': ['admin', 'accountant'],
  'bill-pay': ['admin', 'accountant'],
  'bill-allocate': ['admin', 'accountant'],
  'ticket-invoice': ['admin', 'accountant', 'hr'],
}

// ------------------------------------------------------- roles & permissions
const PERM_PAGES = [
  ['patients', 'المرضى'], ['bookings', 'الحجوزات'], ['visits', 'الزيارات'], ['orders', 'التحاليل والأشعة'],
  ['invoices', 'الفواتير'], ['claims', 'التأمين والمطالبات'], ['purchases', 'المشتريات'], ['suppliers', 'الموردون'],
  ['pharmacy', 'الصيدلية والمخزون'], ['moves', 'حركات المخزون'], ['locations', 'مواقع المخزون'],
  ['employees', 'الموظفون'], ['payroll', 'المرتبات'], ['leaves', 'الإجازات'], ['tickets', 'تذاكر السفر'],
  ['attendance', 'الحضور والبصمة'], ['shifts', 'المناوبات'], ['commissions', 'عمولات الأطباء'],
  ['expenses', 'المصروفات'], ['journal', 'اليومية والمحاسبة'], ['accounts', 'دليل الحسابات'],
  ['reports', 'التقارير'], ['users', 'المستخدمون'], ['roles', 'الأدوار والصلاحيات'],
  ['settings', 'الإعدادات'], ['audit', 'سجل التدقيق'], ['myhr', 'ملفي الوظيفي'],
]
const PERM_ACTIONS = [['view', 'عرض'], ['add', 'إضافة'], ['edit', 'تعديل'], ['del', 'حذف'],
  ['export', 'تصدير'], ['print', 'طباعة'], ['approve', 'اعتماد'], ['pay', 'سداد/تحصيل']]
const ROLE_NAMES = { admin: 'مدير النظام', doctor: 'طبيب', reception: 'استقبال', accountant: 'محاسب', employee: 'موظف', hr: 'موارد بشرية' }
const ALL_ON = { view: true, add: true, edit: true, del: true, export: true, print: true, approve: true, pay: true }

// الصلاحيات الحساسة لا تُمنح تلقائياً لأي دور إلا لمن يحتاجها فعلاً
const PAY_PAGES = { accountant: ['invoices', 'purchases', 'payroll', 'claims', 'expenses'], reception: ['invoices'] }
const APPROVE_PAGES = { accountant: ['claims'], reception: ['claims'], hr: ['leaves', 'tickets'] }

// الصفحات المسموحة لكل دور (نفس تبويبات النظام) — الصلاحيات تُبنى عليها
const PAGE_WHITELIST = {
  doctor: ['patients', 'bookings', 'visits', 'orders', 'myhr'],
  reception: ['patients', 'bookings', 'visits', 'orders', 'invoices', 'claims', 'messages', 'moves', 'locations', 'attendance', 'myhr'],
  accountant: ['patients', 'visits', 'orders', 'invoices', 'claims', 'journal', 'accounts', 'expenses', 'purchases', 'suppliers', 'moves', 'locations', 'pharmacy', 'employees', 'payroll', 'reports', 'attendance', 'myhr'],
  employee: ['myhr'],
  hr: ['employees', 'attendance', 'shifts', 'leaves', 'payroll', 'settings', 'myhr'],
}
// صفحات للقراءة فقط تُضاف لدور معيّن رغم أنها ليست في ACL
const READ_ONLY_EXTRA = { accountant: ['reports'] }

function defaultRolePerms(roleId) {
  const acl = ACL[roleId] || {}
  const pages = PAGE_WHITELIST[roleId] || Object.keys(acl)
  const perms = {}
  for (const pid of pages) {
    if (!PERM_PAGES.some(([x]) => x === pid)) continue
    const level = acl[pid] || (pid === 'myhr' ? 'r' : null) || ((READ_ONLY_EXTRA[roleId] || []).includes(pid) ? 'r' : null)
    if (!level) continue
    const rw = level === 'rw' && pid !== 'myhr'
    perms[pid] = {
      view: true, add: rw, edit: rw, del: rw, export: true, print: true,
      approve: (APPROVE_PAGES[roleId] || []).includes(pid),
      pay: (PAY_PAGES[roleId] || []).includes(pid),
    }
  }
  return perms
}

// أدوار جاهزة تُضاف تلقائياً (يمكن للأدمن تعديل صلاحياتها لاحقاً)
const PRESET_ROLES = [
  {
    id: 'viewer', name: 'مشاهد (عرض فقط)',
    perms: () => Object.fromEntries(PERM_PAGES.map(([pid]) => [pid, {
      view: true, add: false, edit: false, del: false, export: false, print: false, approve: false, pay: false,
    }])),
  },
]

function ensureRoles() {
  if (!Array.isArray(db.roles)) db.roles = []
  for (const preset of PRESET_ROLES) {
    if (!db.roles.some((r) => r.id === preset.id)) {
      db.roles.push({ id: preset.id, name: preset.name, system: true, preset: true, perms: preset.perms() })
    }
  }
  if (!db.roles.some((r) => r.id === 'admin')) {
    db.roles.unshift({ id: 'admin', name: ROLE_NAMES.admin, system: true, perms: { '*': { ...ALL_ON } } })
  }
  for (const id of Object.keys(ACL)) {
    if (id === 'admin') continue
    if (!db.roles.some((r) => r.id === id)) {
      db.roles.push({ id, name: ROLE_NAMES[id] || id, system: true, perms: defaultRolePerms(id) })
    }
  }
}

function rolePerms(roleId) {
  ensureRoles()
  const r = db.roles.find((x) => x.id === roleId)
  return r ? (r.perms || {}) : {}
}

function hasPerm(roleId, page, action) {
  const perms = rolePerms(roleId)
  const set = perms[page] || perms['*']
  return !!(set && set[action])
}

// الإجراءات الحساسة: كل إجراء يحتاج صلاحية محددة على صفحة محددة
const ACTION_PERM = {
  'booking-arrive': ['bookings', 'edit'], 'order-advance': ['orders', 'edit'], 'dispense': ['pharmacy', 'edit'],
  'payroll-run': ['payroll', 'pay'], 'invoice-from-visit': ['invoices', 'add'], 'invoice-direct': ['invoices', 'add'],
  'nphies-eligibility': ['claims', 'view'], 'claim-submit-nphies': ['claims', 'add'],
  'claim-insurer-decision': ['claims', 'approve'], 'claim-remittance': ['claims', 'pay'],
  'fingerprint-punch': ['attendance', 'add'], 'pay-invoice': ['invoices', 'pay'],
  'po-send': ['purchases', 'edit'], 'po-receive': ['purchases', 'edit'], 'po-bill': ['purchases', 'add'],
  'bill-pay': ['purchases', 'pay'], 'bill-allocate': ['purchases', 'pay'], 'invoice-allocate': ['invoices', 'pay'], 'ticket-invoice': ['tickets', 'approve'],
}

// ------------------------------------------------------------------ http
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
}

function send(res, status, body, headers = {}) {
  const isObj = body !== null && typeof body === 'object' && !Buffer.isBuffer(body)
  const data = isObj ? JSON.stringify(body) : body
  res.writeHead(status, {
    'Content-Type': isObj ? 'application/json; charset=utf-8' : (headers['Content-Type'] || 'text/plain; charset=utf-8'),
    ...headers,
  })
  res.end(data)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', (c) => {
      raw += c
      if (raw.length > 2e6) { reject(new Error('body too large')); req.destroy() }
    })
    req.on('end', () => {
      if (!raw) return resolve({})
      try { resolve(JSON.parse(raw)) } catch { reject(new Error('invalid JSON')) }
    })
    req.on('error', reject)
  })
}

function getSessionUser(req) {
  const cookie = req.headers.cookie || ''
  const m = cookie.match(/(?:^|;\s*)nc_session=([a-f0-9]+)/)
  if (!m) return null
  const s = db.sessions[m[1]]
  if (!s || s.expires < Date.now()) return null
  return db.users.find((u) => u.username === s.username && u.active !== false) || null
}

function matches(row, filters) {
  for (const [k, v] of Object.entries(filters)) {
    if (v === undefined || v === null || v === '') continue
    if (String(row[k]) !== String(v)) return false
  }
  return true
}

// -------------------------------------------------------------- audit log
function audit(user, action, collection, id, detail) {
  if (!db.audit) db.audit = []
  db.audit.push({
    id: crypto.randomUUID(), at: new Date().toISOString(),
    user: user ? user.username : 'زائر', name: user ? user.name : '',
    action, collection: collection || '', rowId: id ? String(id) : '', detail: detail || '',
  })
  if (db.audit.length > 1000) db.audit.splice(0, db.audit.length - 1000)
}

// --------------------------------------------------------------- notifications
// إشعارات المريض (محاكاة للعرض): تُسجل رسالة واتساب/بريد عند كل خطوة في رحلة المريض — لا تُرسل رسائل حقيقية
function notify(mrn, channel, step, text, ref) {
  if (!Array.isArray(db.notifications)) db.notifications = []
  const p = db.patients.find((x) => x.mrn === mrn) || {}
  const row = {
    id: nextId(db.notifications, 'id', 'NOT-', 4),
    mrn, patientName: p.name || '', phone: p.phone || '',
    channel, step, text, ref: ref || '', simulated: true,
    createdAt: new Date().toISOString(),
  }
  db.notifications.push(row)
  if (db.notifications.length > 2000) db.notifications.splice(0, db.notifications.length - 2000)
  return row
}

// اسم المجمع كما هو محفوظ في إعدادات الإدارة — يُستخدم في كل رسائل النظام
const clinicName = () => (getSettings().clinicName || 'المجمع الطبي')

function notifyBooking(b) {
  const p = db.patients.find((x) => digits(x.phone) === digits(b.phone)) || {}
  notify(p.mrn || b.mrn || '', 'واتساب', 'تأكيد الحجز',
    `مرحباً ${b.name}، تم تأكيد حجزك في ${clinicName()} — ${b.clinic || b.service || ''}${b.doctor && b.doctor !== '—' ? ' مع ' + b.doctor : ''} يوم ${b.date} الساعة ${b.time}. رقم حجزك ${b.ref}.`, b.ref)
}

// يربط الحجز بملف مريض قائم بنفس رقم الجوال، أو ينشئ ملفاً مبدئياً — حتى يظهر حجز الموقع في قائمة المرضى وملف المريض
function ensureBookingPatient(b, user) {
  let p = null
  if (b.mrn) p = db.patients.find((x) => x.mrn === b.mrn) || null
  if (!p && digits(b.phone)) p = db.patients.find((x) => digits(x.phone) === digits(b.phone)) || null
  if (!p && b.name && digits(b.phone)) {
    p = {
      mrn: '', name: b.name, phone: b.phone,
      nationalId: b.nationalId || '', gender: b.gender || '',
      age: b.age === null || b.age === undefined || b.age === '' ? null : Number(b.age),
      insurer: b.insurer || 'نقدي', notes: 'أُنشئ تلقائياً من حجز',
      createdAt: new Date().toISOString(),
    }
    assignId('patients', p)
    db.patients.push(p)
    audit(user, 'إضافة (ملف تلقائي من حجز)', 'patients', p.mrn)
  }
  if (p && !b.mrn) b.mrn = p.mrn
  return p
}

function notifyReminder(b) {
  const p = db.patients.find((x) => digits(x.phone) === digits(b.phone)) || {}
  notify(p.mrn || '', 'واتساب', 'تذكير بالموعد',
    `تذكير: لديك موعد في ${clinicName()} يوم ${b.date} الساعة ${b.time} — ${b.clinic || ''}${b.doctor ? ' مع ' + b.doctor : ''}. رقم الحجز ${b.ref}. نرجو الحضور قبل الموعد بعشر دقائق.`, b.ref)
}

function notifyCheckin(v) {
  notify(v.mrn, 'واتساب', 'تسجيل الوصول',
    `مرحباً ${v.patientName}، تم تسجيل وصولك لعيادة ${v.specialty} (${v.doctor}). يمكنك متابعة دورك من بوابة المريض على موقعنا.`, v.visitId)
}

function notifyVisitDone(v) {
  notify(v.mrn, 'بريد إلكتروني', 'انتهاء الزيارة',
    `شكراً لزيارتك ${clinicName()}. انتهت زيارتك لعيادة ${v.specialty} مع ${v.doctor}.${v.followUp ? ' موعد المتابعة: ' + v.followUp + '.' : ''} نتمنى لك دوام الصحة.`, v.visitId)
}

function notifyResults(o) {
  notify(o.mrn, 'واتساب', 'النتائج جاهزة',
    `${o.patientName} عزيزنا، نتائج ${o.type === 'معمل' ? 'التحاليل' : 'الأشعة'} (${o.test}${o.bodyPart ? ' — ' + o.bodyPart : ''}) جاهزة الآن. اطلع عليها من بوابة المريض أو استلمها من الاستقبال.`, o.orderNo)
}

function notifyPayment(inv) {
  notify(inv.mrn, 'بريد إلكتروني', 'تأكيد الدفع',
    `تم استلام دفعتك بقيمة ${Number(inv.collected != null ? inv.collected : inv.total).toLocaleString('en')} ر.س ${inv.payMethod === 'بنكي' ? `بالبطاقة البنكية (${inv.cardBrand || ''} ****${inv.cardLast4 || ''})` : 'نقداً'} عن فاتورة ${inv.id}${inv.insurerShare ? ` (يغطي ${inv.insurer} الباقي: ${Number(inv.insurerShare).toLocaleString('en')} ر.س)` : ''}. شكراً لثقتك — ${clinicName()}.`, inv.id)
}

const INSURER_COVERAGE = { 'التعاونية': 80, 'بوبا العربية': 80, 'ميدغلف': 75, 'الراجحي تكافل': 80, 'ملاذ': 70 }
function coverageFor(ins) { return INSURER_COVERAGE[ins] || 80 }

// --------------------------------------------------------------- accounting
// شجرة الحسابات — كل حركة مالية في أي قسم تولّد قيد يومية مزدوج هنا.
const CHART = [
  { code: '1110', name: 'الصندوق / الخزينة', type: 'أصول' },
  { code: '1120', name: 'البنك — الحساب الجاري', type: 'أصول' },
  { code: '1130', name: 'ذمم مدينة — المرضى وشركات التأمين', type: 'أصول' },
  { code: '1140', name: 'المخزون بالصيدلية والمخازن', type: 'أصول' },
  { code: '2110', name: 'ضريبة القيمة المضافة مستحقة', type: 'التزامات' },
  { code: '2210', name: 'ذمم دائنة — الموردون', type: 'التزامات' },
  { code: '2120', name: 'مرتبات مستحقة', type: 'التزامات' },
  { code: '3010', name: 'رأس المال', type: 'حقوق ملكية' },
  { code: '4010', name: 'إيرادات العيادات', type: 'إيرادات' },
  { code: '4020', name: 'إيرادات المعمل', type: 'إيرادات' },
  { code: '4030', name: 'إيرادات الأشعة', type: 'إيرادات' },
  { code: '4040', name: 'إيرادات الصيدلية', type: 'إيرادات' },
  { code: '5010', name: 'مصروف المرتبات', type: 'مصروفات' },
  { code: '5015', name: 'التأمينات الاجتماعية — حصة المنشأة', type: 'مصروفات' },
  { code: '5020', name: 'مصروفات التشغيل', type: 'مصروفات' },
  { code: '5030', name: 'مصروفات أخرى', type: 'مصروفات' },
  { code: '2130', name: 'تأمينات اجتماعية مستحقة السداد', type: 'التزامات' },
]

// قواعد الرواتب حسب الدولة (إعدادات تجريبية قابلة للتعديل من شاشة الإعدادات)
const PAYROLL_PROFILES = {
  SA: {
    name: 'المملكة العربية السعودية', siName: 'GOSI — التأمينات الاجتماعية',
    empRate: 0.0975, employerRate: 0.1175, cap: 45000,
    housingRate: 0.25, transportRate: 0.10,
    eosFirstYears: 5, eosFirstRate: 0.5, eosLaterRate: 1,
    vatRate: 15, currency: 'ر.س',
  },
  EG: {
    name: 'مصر', siName: 'التأمينات الاجتماعية',
    empRate: 0.11, employerRate: 0.1875, cap: 12600,
    housingRate: 0, transportRate: 0,
    eosFirstYears: 5, eosFirstRate: 0.5, eosLaterRate: 1,
    vatRate: 14, currency: 'ج.م',
  },
}

const DEFAULT_SETTINGS = {
  id: 'main', clinicName: 'مجمع النور الطبي', brand: 'نور كير', tagline: 'رعاية متكاملة تحت سقف واحد',
  phone: '+966 11 555 0100', email: 'info@clinic-demo.example', address: 'الرياض، السعودية (بيانات تجريبية)',
  currency: 'ر.س', vatRate: 15, country: 'SA',
  modules: {
    orders: true, invoices: true, pharmacy: true, purchases: true, inventory: true,
    accounting: true, payroll: true, leaves: true, employees: true, messages: true,
    reports: true, commissions: true, users: true, attendance: true,
  },
  attendance: { latePerMinute: 5, graceMinutes: 10, absenceDivisor: 30 },
  leave: { annual: 21, annualSenior: 30, seniorYears: 5, sick: 30, emergency: 7 },
}

function getSettings() {
  if (!Array.isArray(db.settings)) db.settings = []
  let s = db.settings.find((x) => x.id === 'main')
  if (!s) { s = JSON.parse(JSON.stringify(DEFAULT_SETTINGS)); db.settings.push(s) }
  return s
}
function vatPct() { return Number(getSettings().vatRate) || 0 }
function vatRate() { return vatPct() / 100 }
function payrollProfile() { return PAYROLL_PROFILES[getSettings().country] || PAYROLL_PROFILES.SA }

const DEFAULT_COMMISSIONS = [
  { doctor: 'د. محمد العتيبي', cashPct: 35, insPct: 25, procPct: 40 },
  { doctor: 'د. هالة القحطاني', cashPct: 35, insPct: 25, procPct: 40 },
  { doctor: 'د. سعود الدوسري', cashPct: 30, insPct: 22, procPct: 35 },
  { doctor: 'د. نورة الشمري', cashPct: 35, insPct: 25, procPct: 40 },
  { doctor: 'د. طارق الحربي', cashPct: 35, insPct: 25, procPct: 40 },
  { doctor: 'د. ياسمين الغامدي', cashPct: 30, insPct: 22, procPct: 35 },
  { doctor: 'د. أحمد المطيري', cashPct: 30, insPct: 20, procPct: 35 },
  { doctor: 'د. مروة الزهراني', cashPct: 30, insPct: 22, procPct: 35 },
  { doctor: 'د. خالد العنزي', cashPct: 35, insPct: 25, procPct: 40 },
]

const DEPT_ACCOUNT = { clinics: '4010', lab: '4020', rad: '4030', pharmacy: '4040' }
const EXPENSE_ACCOUNT = { 'إيجار': '5020', 'مرافق': '5020', 'مستهلكات طبية': '5020', 'صيانة': '5020', 'تسويق': '5020', 'أخرى': '5030' }

function lineDept(label) {
  const s = String(label || '')
  if (s.includes('تحليل') || s.includes('معمل')) return 'lab'
  if (s.includes('أشعة')) return 'rad'
  if (s.includes('صيدلية') || s.includes('دواء')) return 'pharmacy'
  return 'clinics'
}

// قيد مزدوج متوازن، مع منع التكرار لنفس المستند (refType+refId)
function postJournal(refType, refId, memo, date, lines) {
  if (!Array.isArray(db.journal)) db.journal = []
  if (refType && refId && db.journal.some((j) => j.refType === refType && j.refId === refId)) return null
  const d = lines.reduce((s, l) => s + (Number(l.debit) || 0), 0)
  const c = lines.reduce((s, l) => s + (Number(l.credit) || 0), 0)
  if (!d || Math.abs(d - c) > 0.001) return null
  const je = {
    id: nextId(db.journal, 'id', 'JE-', 4),
    date: date || new Date().toISOString().slice(0, 10),
    memo, refType, refId, lines, createdAt: new Date().toISOString(),
  }
  db.journal.push(je)
  return je
}

function journalInvoice(inv) {
  const byDept = {}
  for (const l of inv.lines || []) {
    const d = lineDept(l.label)
    byDept[d] = (byDept[d] || 0) + (Number(l.qty) || 1) * (Number(l.price) || 0)
  }
  const lines = [{ account: '1130', debit: inv.total, credit: 0, label: `فاتورة ${inv.id}` }]
  for (const [d, amt] of Object.entries(byDept)) lines.push({ account: DEPT_ACCOUNT[d], debit: 0, credit: amt, label: 'إيراد' })
  if (Number(inv.vat)) lines.push({ account: '2110', debit: 0, credit: inv.vat, label: `ضريبة ق.م ${vatPct()}%` })
  return postJournal('invoice', inv.id, `فاتورة ${inv.id} — ${inv.patientName} (${inv.kind}${inv.insurer ? ` ${inv.insurer}` : ''})`, inv.date, lines)
}

function journalPayment(inv, date) {
  const bank = inv.payMethod === 'بنكي'
  // فاتورة تأمين: المريض يسدد حصته فقط، وحصة شركة التأمين تبقى ذمة عليها في 1130
  const collected = Number(inv.collected != null ? inv.collected : inv.total)
  return postJournal('payment', inv.id, `تحصيل فاتورة ${inv.id} — ${inv.patientName} (${bank ? 'بنكي' : 'نقدي'})`, date || new Date().toISOString().slice(0, 10), [
    { account: bank ? '1120' : '1110', debit: collected, credit: 0, label: bank ? 'تحصيل بنكي — بطاقة' : 'تحصيل نقدي' },
    { account: '1130', debit: 0, credit: collected, label: inv.insurerShare ? 'سداد ذمم — حصة المريض' : 'سداد ذمم' },
  ])
}

function journalPayroll(runId, month, t) {
  const lines = [{ account: '5010', debit: t.gross, credit: 0, label: 'مرتبات وبدلات' }]
  if (t.siEmployer) lines.push({ account: '5015', debit: t.siEmployer, credit: 0, label: 'حصة المنشأة في التأمينات' })
  if (t.deductions) lines.push({ account: '5010', debit: 0, credit: t.deductions, label: 'استقطاعات تأخير وغياب' })
  lines.push({ account: '1110', debit: 0, credit: t.net, label: 'صرف من الخزينة' })
  if (t.siTotal) lines.push({ account: '2130', debit: 0, credit: t.siTotal, label: 'تأمينات مستحقة السداد' })
  return postJournal('payroll', runId, `مرتبات شهر ${month}`, `${month}-28`, lines)
}

function journalExpense(e) {
  const acc = e.account || EXPENSE_ACCOUNT[e.category] || '5030'
  return postJournal('expense', e.id, `مصروف: ${e.title}`, e.date, [
    { account: acc, debit: e.amount, credit: 0, label: e.category || 'مصروف' },
    { account: '1110', debit: 0, credit: e.amount, label: 'صرف من الخزينة' },
  ])
}


// ---------- تحصيل/سداد على الحساب: توزيع مبلغ واحد على الفواتير المفتوحة الأقدم فالأحدث
const r2 = (n) => Math.round(Number(n) * 100) / 100

function invOwed(inv) {
  if (inv.insurer && inv.insurer !== 'نقدي') {
    if (inv.patientShare != null && inv.insurerShare != null) return r2(inv.patientShare)
    const pct = Number(inv.coveragePct) || coverageFor(inv.insurer)
    return r2(Number(inv.total) - Math.round(Number(inv.total) * pct) / 100)
  }
  return r2(inv.total)
}
function invRemaining(inv) { return Math.max(0, r2(invOwed(inv) - Number(inv.paidAmount || 0))) }

function applyInvoicePayment(inv, amount, method, user, date) {
  const today = date || new Date().toISOString().slice(0, 10)
  inv.payments = Array.isArray(inv.payments) ? inv.payments : []
  const pay = {
    payId: `PAY-${inv.id}-${inv.payments.length + 1}`, date: today, amount: r2(amount), method,
    by: (user && (user.name || user.username)) || '', at: new Date().toISOString(),
  }
  inv.payments.push(pay)
  inv.paidAmount = r2(Number(inv.paidAmount || 0) + pay.amount)
  inv.collected = inv.paidAmount
  inv.payMethod = method
  const bank = method === 'بنكي'
  postJournal('payment', pay.payId, `تحصيل على الحساب ${inv.id} — ${inv.patientName} (${bank ? 'بنكي' : 'نقدي'})`, today, [
    { account: bank ? '1120' : '1110', debit: pay.amount, credit: 0, label: bank ? 'تحصيل بنكي' : 'تحصيل نقدي' },
    { account: '1130', debit: 0, credit: pay.amount, label: inv.insurerShare || (inv.insurer && inv.insurer !== 'نقدي') ? 'سداد ذمم — حصة المريض' : 'سداد ذمم' },
  ])
  if (invRemaining(inv) > 0.001) { inv.status = 'مدفوعة جزئياً'; return pay }
  inv.status = 'مدفوعة'
  inv.paidAt = new Date().toISOString()
  if (bank) { inv.cardBrand = ''; inv.cardLast4 = ''; inv.simulated = true }
  if (inv.insurer && inv.insurer !== 'نقدي') {
    const pct = Number(inv.coveragePct) || coverageFor(inv.insurer)
    const share = Math.round(Number(inv.total) * pct) / 100
    inv.coveragePct = pct
    inv.insurerShare = share
    inv.patientShare = Math.round((Number(inv.total) - share) * 100) / 100
    inv.collected = inv.patientShare
    if (!inv.claimId) {
      const claim = {
        claimId: nextId(db.claims, 'claimId', 'CLM-', 3), kind: 'مطالبة',
        mrn: inv.mrn, patientName: inv.patientName, insurer: inv.insurer,
        service: `فاتورة ${inv.id} — ${inv.kind}`, amount: share, status: 'مقدمة',
        date: today, invoiceId: inv.id,
        note: 'أُنشئت تلقائياً عند تحصيل حصة المريض', simulated: true,
        createdAt: new Date().toISOString(),
      }
      db.claims.push(claim)
      inv.claimId = claim.claimId
    }
  } else {
    inv.collected = inv.total
  }
  notifyPayment(inv)
  return pay
}

function billRemaining(po) {
  const paid = (Array.isArray(po.payments) ? po.payments : []).reduce((s, p) => s + Number(p.amount || 0), 0)
  return Math.max(0, r2(Number(po.billTotal || 0) - paid))
}
function applyBillPayment(po, amount, method, date, ref, user) {
  po.payments = Array.isArray(po.payments) ? po.payments : []
  const total = Number(po.billTotal || 0)
  const payment = {
    payId: `PAY-${po.poId}-${po.payments.length + 1}`,
    date: date || new Date().toISOString().slice(0, 10),
    amount: r2(amount), method, ref: ref || '',
    by: (user && (user.name || user.username)) || '', at: new Date().toISOString(),
  }
  po.payments.push(payment)
  const paidNow = po.payments.reduce((s, p) => s + Number(p.amount || 0), 0)
  po.paidAmount = r2(paidNow)
  po.dueAmount = r2(total - paidNow)
  po.billStatus = po.dueAmount <= 0.001 ? 'مدفوع' : 'مدفوع جزئياً'
  po.paidDate = payment.date
  journalBillPay(po, payment)
  return payment
}

function journalPoBill(po) {
  return postJournal('po-bill', po.poId, `فاتورة مورد ${po.billId} — ${po.supName} (أمر شراء ${po.poId})`, po.billDate, [
    { account: '1140', debit: po.billTotal, credit: 0, label: 'إضافة للمخزون' },
    { account: '2210', debit: 0, credit: po.billTotal, label: 'مستحق للمورد' },
  ])
}

function journalBillPay(po, payment) {
  const p = payment || {
    amount: Number(po.paidAmount || po.billTotal || 0),
    method: po.payMethod === 'بنكي' ? 'بنكي' : 'نقدي',
    date: po.paidDate || new Date().toISOString().slice(0, 10),
  }
  if (!(Number(p.amount) > 0)) return null
  const bank = p.method === 'بنكي'
  return postJournal('bill-pay', p.payId || po.poId, `سداد مورد ${po.supName} — ${po.billId} (${bank ? 'تحويل بنكي' : 'نقدي'})`, p.date, [
    { account: '2210', debit: Number(p.amount), credit: 0, label: 'سداد مستحقات مورد' },
    { account: bank ? '1120' : '1110', debit: 0, credit: Number(p.amount), label: bank ? 'صرف من البنك' : 'صرف من الخزينة' },
  ])
}

function locationName(locId) {
  const l = (db.locations || []).find((x) => x.locId === locId)
  return l ? l.name : 'الصيدلية'
}

function addMove(sku, name, qty, from, to, refType, refId, note) {
  if (!Array.isArray(db.moves)) db.moves = []
  db.moves.push({
    mvId: nextId(db.moves, 'mvId', 'MV-', 5), date: new Date().toISOString().slice(0, 10),
    sku, name, qty, from, to, refType, refId, note,
  })
}

// ترحيل البيانات الموجودة (ترقية من نسخة قديمة أو بذرة جديدة): بناء القيود من المستندات
function ensureAccounting() {
  if (!Array.isArray(db.accounts) || !db.accounts.length) db.accounts = CHART.map((a) => ({ ...a }))
  for (const a of CHART) if (!db.accounts.some((x) => x.code === a.code)) db.accounts.push({ ...a })
  if (!Array.isArray(db.commissions) || !db.commissions.length) db.commissions = DEFAULT_COMMISSIONS.map((c) => ({ ...c }))
  getSettings()
  if (!Array.isArray(db.journal)) db.journal = []
  if (!Array.isArray(db.expenses)) db.expenses = []
  if (db.journal.length) return
  // رصيد افتتاحي: رأس المال في الخزينة
  postJournal('opening', 'OPEN-0001', 'قيد افتتاحي — رأس المال المدفوع', '2026-11-01', [
    { account: '1110', debit: 600000, credit: 0, label: 'إيداع افتتاحي' },
    { account: '3010', debit: 0, credit: 600000, label: 'رأس المال' },
  ])
  const invoices = [...(db.invoices || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)))
  for (const inv of invoices) {
    journalInvoice(inv)
    if (inv.status === 'مدفوعة') journalPayment(inv, inv.date)
  }
  const months = {}
  for (const p of db.payroll || []) {
    const t = months[p.month] || (months[p.month] = { gross: 0, siEmployer: 0, siTotal: 0, net: 0, deductions: 0 })
    t.gross += Number(p.gross) || ((Number(p.basic) || 0) + (Number(p.allowance) || 0))
    t.siEmployer += Number(p.gosiEmployer) || 0
    t.siTotal += (Number(p.gosiEmp) || 0) + (Number(p.gosiEmployer) || 0)
    t.net += Number(p.net) || 0
    t.deductions += Number(p.attDeductions) || (p.gross ? 0 : (Number(p.deduction) || 0))
  }
  for (const [m, t] of Object.entries(months).sort()) journalPayroll(`PR-${m}`, m, t)
  for (const c of db.claims || []) {
    if (c.status === 'مسددة' && Number(c.approvedAmount) && c.remittanceAt) {
      postJournal('remittance', c.claimId, `تحويل ${c.insurer} — تسوية مطالبة ${c.claimId}`, String(c.remittanceAt).slice(0, 10), [
        { account: '1120', debit: Number(c.approvedAmount), credit: 0, label: 'تحويل بنكي من شركة التأمين' },
        { account: '1130', debit: 0, credit: Number(c.approvedAmount), label: 'تسوية ذمم شركات التأمين' },
      ])
    }
  }
  for (const e of [...db.expenses].sort((a, b) => String(a.date).localeCompare(String(b.date)))) journalExpense(e)
  // رصيد افتتاحي للمخزون: قيمة الرصيد الحالي ناقص قيمة فواتير الموردين المبذورة
  const billedTotal = (db.purchases || []).filter((po) => po.billStatus === 'مفوتر' || po.billStatus === 'مدفوع').reduce((s, po) => s + (Number(po.billTotal) || 0), 0)
  const stockValue = (db.pharmacy || []).reduce((s, p) => s + (Number(p.qty) || 0) * (Number(p.cost) || 0), 0)
  const openingStock = Math.max(0, stockValue - billedTotal)
  if (openingStock > 0) {
    postJournal('opening', 'OPEN-0002', 'قيد افتتاحي — رصيد المخزون الافتتاحي', '2026-11-01', [
      { account: '1140', debit: openingStock, credit: 0, label: 'رصيد افتتاحي' },
      { account: '3010', debit: 0, credit: openingStock, label: 'رأس المال' },
    ])
  }
  for (const po of [...(db.purchases || [])].sort((a, b) => String(a.poId).localeCompare(String(b.poId)))) {
    if (['مفوتر', 'مدفوع', 'مدفوع جزئياً'].includes(po.billStatus)) journalPoBill(po)
    if (Array.isArray(po.payments) && po.payments.length) {
      for (const pay of po.payments) journalBillPay(po, pay)
    } else if (po.billStatus === 'مدفوع') {
      journalBillPay(po)
    }
  }
  if (db.journal.length) saveDb()
}

// --------------------------------------------------------------- actions
const ORDER_FLOW = ['تم الطلب', 'مع الفني', 'جاري التنفيذ', 'النتيجة جاهزة', 'تمت الطباعة', 'تم التسليم للمريض']

function runAction(name, body, user) {
  if (name === 'booking-arrive') {
    const b = db.bookings.find((x) => x.ref === body.ref)
    if (!b) return [404, { error: 'الحجز غير موجود' }]
    b.status = 'وصل'
    const p = ensureBookingPatient(b, user)
    const today = new Date().toISOString().slice(0, 10)
    const isRad = b.kind === 'radiology' || b.kind === 'أشعة'
    const isLab = b.kind === 'lab' || b.kind === 'تحاليل'
    if (isLab || isRad) {
      const dupO = db.orders.find((x) => x.bookingRef === b.ref)
      if (dupO) { saveDb(); return [200, { ok: true, orderNo: dupO.orderNo, status: b.status, duplicate: true }] }
      const o = {
        type: isRad ? 'أشعة' : 'معمل', test: b.service || '', bodyPart: '',
        mrn: p ? p.mrn : '', patientName: b.name, visitId: null, bookingRef: b.ref,
        date: today, price: Number(b.price) || 0, status: 'تم الطلب', result: '',
        createdAt: new Date().toISOString(),
      }
      assignId('orders', o)
      db.orders.push(o)
      saveDb()
      return [200, { ok: true, orderNo: o.orderNo, status: b.status }]
    }
    const dupV = db.visits.find((x) => x.bookingRef === b.ref)
    if (dupV) { saveDb(); return [200, { ok: true, visitId: dupV.visitId, status: b.status, duplicate: true }] }
    const v = {
      mrn: p ? p.mrn : '', patientName: b.name,
      doctor: b.doctor && b.doctor !== '—' ? b.doctor : '—',
      specialty: String(b.service || '').replace(/^عيادة\s*/, ''),
      date: today, stage: 'جديد', bookingRef: b.ref,
      vitals: { bp: '', pulse: '', temp: '', weight: '' },
      complaint: b.notes || '', diagnosis: '', prescription: '', followUp: '',
      payment: p && p.insurer && p.insurer !== 'نقدي' ? 'تأمين' : 'نقدي',
      insurer: p && p.insurer && p.insurer !== 'نقدي' ? p.insurer : null,
      amount: Number(b.price) || 0, status: 'غير مدفوع', orders: [],
      createdAt: new Date().toISOString(),
    }
    assignId('visits', v)
    db.visits.push(v)
    if (v.mrn) notifyCheckin(v)
    saveDb()
    return [200, { ok: true, visitId: v.visitId, status: b.status }]
  }

  if (name === 'order-advance') {
    const o = db.orders.find((x) => x.orderNo === body.orderNo)
    if (!o) return [404, { error: 'الطلب غير موجود' }]
    const i = ORDER_FLOW.indexOf(o.status)
    o.status = body.status && ORDER_FLOW.includes(body.status)
      ? body.status
      : ORDER_FLOW[Math.min(i + 1, ORDER_FLOW.length - 1)]
    if (body.result !== undefined) o.result = body.result
    if (body.attachmentName !== undefined) o.attachmentName = body.attachmentName
    if (body.attachmentData !== undefined) o.attachmentData = body.attachmentData
    o.updatedAt = new Date().toISOString()
    if (o.status === 'النتيجة جاهزة') notifyResults(o)
    saveDb()
    return [200, o]
  }

  if (name === 'dispense') {
    const item = db.pharmacy.find((x) => x.sku === body.sku)
    if (!item) return [404, { error: 'الصنف غير موجود' }]
    const qty = Math.max(1, parseInt(body.qty, 10) || 1)
    if (item.qty < qty) return [400, { error: `الرصيد غير كافٍ (المتاح ${item.qty})` }]
    item.qty -= qty
    item.updatedAt = new Date().toISOString()
    addMove(item.sku, item.name, -qty, locationName(item.location), 'صرف للمرضى', 'dispense', `${item.sku}-${Date.now()}`, 'صرف من الصيدلية')
    const saleAmount = qty * (Number(item.price) || 0)
    if (saleAmount > 0) {
      postJournal('dispense', `${item.sku}-${item.updatedAt}`, `بيع صيدلية: ${item.name} ×${qty}`, undefined, [
        { account: '1110', debit: saleAmount, credit: 0, label: 'بيع نقدي' },
        { account: '4040', debit: 0, credit: saleAmount, label: 'إيراد صيدلية' },
      ])
    }
    saveDb()
    return [200, item]
  }

  if (name === 'payroll-run') {
    const month = body.month // 'YYYY-MM'
    if (!/^\d{4}-\d{2}$/.test(String(month || ''))) return [400, { error: 'صيغة الشهر غير صحيحة' }]
    if (db.payroll.some((p) => p.month === month)) return [400, { error: 'مرتبات هذا الشهر مولدة بالفعل' }]
    const prof = payrollProfile()
    const s = getSettings()
    const attRules = s.attendance || DEFAULT_SETTINGS.attendance
    const [y, m] = month.split('-').map(Number)
    const runId = `PR-${y}-${String(m).padStart(2, '0')}`
    let n = 0
    const totals = { gross: 0, siEmployer: 0, siTotal: 0, net: 0, deductions: 0 }
    const slips = db.employees.map((e) => {
      const basic = Number(e.salary) || 0
      const housing = Math.round(basic * prof.housingRate)
      const transport = Math.round(basic * prof.transportRate)
      const other = Number(e.otherAllowance) || 0
      const gross = basic + housing + transport + other
      const siBase = Math.min(basic + housing, prof.cap)
      const gosiEmp = Math.round(siBase * prof.empRate)
      const gosiEmployer = Math.round(siBase * prof.employerRate)
      const att = (db.attendance || []).find((a) => a.empId === e.empId && a.month === month) || {}
      const lateMin = Math.max(0, (att.lateMinutes || 0) - (attRules.graceMinutes || 0) * (att.lateCount || 0))
      const lateDeduction = Math.round(lateMin * (attRules.latePerMinute || 0))
      const absenceDeduction = Math.round((att.absenceDays || 0) * (gross / (attRules.absenceDivisor || 30)))
      const attDeductions = lateDeduction + absenceDeduction
      const net = gross - gosiEmp - attDeductions
      const years = e.hireDate ? (Date.now() - new Date(e.hireDate).getTime()) / (365.25 * 864e5) : 0
      const eosRate = years < prof.eosFirstYears ? prof.eosFirstRate / 12 : prof.eosLaterRate / 12
      const eosAccrual = Math.round(gross * eosRate)
      totals.gross += gross; totals.siEmployer += gosiEmployer
      totals.siTotal += gosiEmp + gosiEmployer; totals.net += net; totals.deductions += attDeductions
      return {
        payslipId: `PS-${String(m).padStart(2, '0')}-${String(++n).padStart(3, '0')}`,
        runId, month, empId: e.empId, name: e.name, country: s.country,
        basic, housing, transport, otherAllowance: other, gross,
        siBase, gosiEmp, gosiEmployer,
        lateMinutes: att.lateMinutes || 0, lateCount: att.lateCount || 0, absenceDays: att.absenceDays || 0,
        lateDeduction, absenceDeduction, attDeductions,
        allowance: housing + transport + other, deduction: gosiEmp + attDeductions,
        net, eosAccrual,
        createdAt: new Date().toISOString(),
      }
    })
    db.payroll.push(...slips)
    journalPayroll(runId, month, totals)
    saveDb()
    return [200, { runId, count: slips.length, totals }]
  }

  if (name === 'invoice-from-visit') {
    const v = db.visits.find((x) => x.visitId === body.visitId)
    if (!v) return [404, { error: 'الزيارة غير موجودة' }]
    if (db.invoices.some((i) => i.visitId === v.visitId)) return [400, { error: 'لهذه الزيارة فاتورة بالفعل' }]
    const lines = [{ label: `كشف ${v.specialty} - ${v.doctor}`, qty: 1, price: v.amount }]
    for (const no of v.orders || []) {
      const o = db.orders.find((x) => x.orderNo === no)
      if (o) lines.push({ label: `${o.test} (${o.type === 'معمل' ? 'تحليل' : 'أشعة'})`, qty: 1, price: o.price })
    }
    for (const l of body.extraLines || []) {
      if (l && l.label && Number(l.price) > 0) lines.push({ label: String(l.label), qty: Math.max(1, parseInt(l.qty, 10) || 1), price: Number(l.price) })
    }
    const subtotal = lines.reduce((s, l) => s + l.qty * l.price, 0)
    const vat = Math.round(subtotal * vatRate())
    const inv = {
      id: nextId(db.invoices, 'id', 'INV-', 4), visitId: v.visitId, mrn: v.mrn,
      patientName: v.patientName, date: new Date().toISOString().slice(0, 10),
      lines, subtotal, vat, total: subtotal + vat,
      kind: v.payment, insurer: v.insurer || null, status: 'غير مدفوعة',
      createdAt: new Date().toISOString(),
    }
    db.invoices.push(inv)
    journalInvoice(inv)
    saveDb()
    return [200, inv]
  }

  if (name === 'invoice-direct') {
    const patient = db.patients.find((x) => x.mrn === String(body.mrn || ''))
    if (!patient) return [404, { error: 'المريض غير موجود' }]
    const lines = []
    for (const l of body.lines || []) {
      if (l && String(l.label || '').trim() && Number(l.price) > 0) {
        lines.push({ label: String(l.label).trim(), qty: Math.max(1, parseInt(l.qty, 10) || 1), price: Number(l.price) })
      }
    }
    if (!lines.length) return [400, { error: 'أضف بنداً واحداً على الأقل بسعر صحيح' }]
    const subtotal = lines.reduce((s, l) => s + l.qty * l.price, 0)
    const vat = Math.round(subtotal * vatRate())
    const kind = body.kind === 'تأمين' ? 'تأمين' : 'نقدي'
    let insurer = kind === 'تأمين' ? (body.insurer || patient.insurer || null) : null
    if (insurer === 'نقدي') insurer = null
    const inv = {
      id: nextId(db.invoices, 'id', 'INV-', 4), visitId: null, mrn: patient.mrn,
      patientName: patient.name, date: new Date().toISOString().slice(0, 10),
      lines, subtotal, vat, total: subtotal + vat,
      kind, insurer, status: 'غير مدفوعة', direct: true,
      createdAt: new Date().toISOString(),
    }
    db.invoices.push(inv)
    journalInvoice(inv)
    saveDb()
    return [200, inv]
  }

  if (name === 'nphies-eligibility') {
    // محاكاة فحص أهلية نفيس (NPHIES) — لا يوجد اتصال فعلي بالمنصة
    const patient = db.patients.find((x) => x.mrn === String(body.mrn || ''))
    if (!patient) return [404, { error: 'المريض غير موجود' }]
    const insurer = String(body.insurer || patient.insurer || '')
    const coverage = coverageFor(insurer)
    return [200, {
      simulated: true, eligible: true, status: 'تغطية نشطة',
      memberId: patient.nationalId || patient.mrn, patientName: patient.name, insurer,
      coveragePct: coverage, networkClass: 'فئة أ', copay: '20 ر.س للكشف',
      ref: 'NPH-ELG-' + Date.now().toString(36).toUpperCase(),
      at: new Date().toISOString(),
    }]
  }

  if (name === 'claim-submit-nphies') {
    const c = db.claims.find((x) => x.claimId === String(body.id || ''))
    if (!c) return [404, { error: 'المطالبة غير موجودة' }]
    if (c.nphiesRef) return [400, { error: 'أرسلت لنفيس بالفعل' }]
    c.nphiesStatus = 'مُحالة لنفيس'
    c.nphiesRef = 'NPH-CLM-' + Date.now().toString(36).toUpperCase()
    c.nphiesAt = new Date().toISOString()
    c.simulated = true
    saveDb()
    return [200, c]
  }

  if (name === 'claim-insurer-decision') {
    // محاكاة رد شركة التأمين على المطالبة (اعتماد / اعتماد جزئي / رفض)
    const c = db.claims.find((x) => x.claimId === String(body.id || ''))
    if (!c) return [404, { error: 'المطالبة غير موجودة' }]
    if (c.status === 'مسددة') return [400, { error: 'المطالبة مسددة بالفعل' }]
    const d = String(body.decision || '')
    if (d === 'approved') { c.status = 'معتمدة'; c.approvedAmount = Number(c.amount) }
    else if (d === 'partial') {
      const amt = Math.round(Number(body.approvedAmount) * 100) / 100
      if (!amt || amt >= Number(c.amount)) return [400, { error: 'مبلغ الاعتماد الجزئي يجب أن يكون أقل من قيمة المطالبة وأكبر من صفر' }]
      c.status = 'معتمدة جزئياً'; c.approvedAmount = amt
    } else if (d === 'rejected') { c.status = 'مرفوضة' }
    else return [400, { error: 'قرار غير معروف' }]
    if (body.note) c.note = String(body.note).slice(0, 200)
    c.decidedAt = new Date().toISOString()
    c.simulated = true
    saveDb()
    return [200, c]
  }

  if (name === 'claim-remittance') {
    // محاكاة تحويل شركة التأمين: يسدد الذمة محاسبياً (مدين 1120 بنك / دائن 1130 ذمم تأمين)
    const c = db.claims.find((x) => x.claimId === String(body.id || ''))
    if (!c) return [404, { error: 'المطالبة غير موجودة' }]
    if (c.status === 'مسددة') return [400, { error: 'سُددت بالفعل' }]
    if (c.status !== 'معتمدة' && c.status !== 'معتمدة جزئياً') return [400, { error: 'لا يمكن تسجيل التحويل قبل اعتماد شركة التأمين' }]
    const amt = Math.round(Number(c.approvedAmount) * 100) / 100
    postJournal('remittance', c.claimId, `تحويل ${c.insurer} — تسوية مطالبة ${c.claimId}`, new Date().toISOString().slice(0, 10), [
      { account: '1120', debit: amt, credit: 0, label: 'تحويل بنكي من شركة التأمين' },
      { account: '1130', debit: 0, credit: amt, label: 'تسوية ذمم شركات التأمين' },
    ])
    c.status = 'مسددة'
    c.remittanceAt = new Date().toISOString()
    c.nphiesStatus = 'مسددة'
    c.simulated = true
    saveDb()
    return [200, c]
  }

  if (name === 'fingerprint-punch') {
    // محاكاة جهاز البصمة: تسجيل حضور/انصراف، يغذي سجل الحضور الشهري وخصومات المرتبات
    const emp = db.employees.find((x) => x.empId === String(body.empId || ''))
    if (!emp) return [404, { error: 'الموظف غير موجود' }]
    if (!Array.isArray(db.attlog)) db.attlog = []
    const now = new Date(Date.now() + 3 * 3600e3) // توقيت الرياض
    const today = now.toISOString().slice(0, 10)
    const month = today.slice(0, 7)
    const hhmm = now.toISOString().slice(11, 16)
    const open = db.attlog.find((r) => r.empId === emp.empId && r.date === today && !r.out)
    if (open) {
      open.out = hhmm
      const [ih, im] = open.in.split(':').map(Number)
      const [oh, om] = hhmm.split(':').map(Number)
      open.hours = Math.round(((oh * 60 + om) - (ih * 60 + im)) / 6) / 10
      saveDb()
      return [200, { type: 'انصراف', row: open, simulated: true }]
    }
    const shift = (db.shifts || [])[0] || { from: '09:00', graceMinutes: 10 }
    const [sh, sm] = String(shift.from || '09:00').split(':').map(Number)
    const [ih2, im2] = hhmm.split(':').map(Number)
    const [eh, em] = String(shift.to || '17:00').split(':').map(Number)
    const afterShift = (ih2 * 60 + im2) > (eh * 60 + em)
    const late = afterShift ? 0 : Math.max(0, (ih2 * 60 + im2) - (sh * 60 + sm) - (Number(shift.graceMinutes) || 0))
    const row = {
      id: nextId(db.attlog, 'id', 'PCH-', 4),
      empId: emp.empId, name: emp.name, date: today, in: hhmm, out: null,
      lateMinutes: late, method: 'بصمة (محاكاة)', simulated: true,
      createdAt: new Date().toISOString(),
    }
    db.attlog.push(row)
    // تحديث السجل الشهري الذي يتغذى منه مسير المرتبات
    if (!Array.isArray(db.attendance)) db.attendance = []
    let att = db.attendance.find((a) => a.empId === emp.empId && a.month === month)
    if (!att) {
      att = { id: nextId(db.attendance, 'id', 'AT-', 5), empId: emp.empId, name: emp.name, month, lateCount: 0, lateMinutes: 0, absenceDays: 0, createdAt: new Date().toISOString() }
      db.attendance.push(att)
    }
    if (late > 0) { att.lateCount = (att.lateCount || 0) + 1; att.lateMinutes = (att.lateMinutes || 0) + late }
    if (afterShift) row.afterShift = true
    saveDb()
    return [200, { type: 'حضور', row, lateMinutes: late, afterShift, simulated: true }]
  }

  if (name === 'pay-invoice') {
    const inv = db.invoices.find((x) => x.id === String(body.id || ''))
    if (!inv) return [404, { error: 'الفاتورة غير موجودة' }]
    if (inv.status === 'مدفوعة') return [400, { error: 'الفاتورة مدفوعة بالفعل' }]
    const method = body.method === 'بنكي' ? 'بنكي' : 'نقدي'
    if (Number(inv.paidAmount) > 0) {
      applyInvoicePayment(inv, invRemaining(inv), method, user)
      saveDb()
      return [200, inv]
    }
    inv.status = 'مدفوعة'
    inv.payMethod = method
    inv.paidAt = new Date().toISOString()
    if (method === 'بنكي') {
      // محاكاة فقط للعرض التجريبي: لا يُستقبل أو يُخزن رقم بطاقة كامل إطلاقاً — آخر 4 أرقام والنوع فقط
      inv.cardBrand = String(body.cardBrand || 'بطاقة').slice(0, 30)
      inv.cardLast4 = String(body.cardLast4 || '').replace(/\D/g, '').slice(-4) || '0000'
      inv.simulated = true
    }
    if (inv.insurer && inv.insurer !== 'نقدي') {
      // فاتورة تأمين: نحصّل من المريض حصته (copay) فقط وننشئ مطالبة لشركة التأمين بحصتها
      const pct = Number(inv.coveragePct) || coverageFor(inv.insurer)
      const share = Math.round(Number(inv.total) * pct) / 100
      inv.coveragePct = pct
      inv.insurerShare = share
      inv.patientShare = Math.round((Number(inv.total) - share) * 100) / 100
      inv.collected = inv.patientShare
      const claim = {
        claimId: nextId(db.claims, 'claimId', 'CLM-', 3), kind: 'مطالبة',
        mrn: inv.mrn, patientName: inv.patientName, insurer: inv.insurer,
        service: `فاتورة ${inv.id} — ${inv.kind}`, amount: share, status: 'مقدمة',
        date: new Date().toISOString().slice(0, 10), invoiceId: inv.id,
        note: 'أُنشئت تلقائياً عند تحصيل حصة المريض', simulated: true,
        createdAt: new Date().toISOString(),
      }
      db.claims.push(claim)
      inv.claimId = claim.claimId
    } else {
      inv.collected = inv.total
    }
    journalPayment(inv)
    notifyPayment(inv)
    saveDb()
    return [200, inv]
  }


  if (name === 'invoice-allocate') {
    const mrn = String(body.mrn || '')
    const amount = r2(body.amount)
    if (!mrn) return [400, { error: 'اختر المريض' }]
    if (!(amount > 0)) return [400, { error: 'اكتب مبلغاً صحيحاً' }]
    const open = db.invoices
      .filter((i) => i.mrn === mrn && i.status !== 'مدفوعة' && invRemaining(i) > 0.001)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.id).localeCompare(String(b.id)))
    if (!open.length) return [400, { error: 'لا توجد فواتير مفتوحة لهذا المريض' }]
    const totalDue = r2(open.reduce((s, i) => s + invRemaining(i), 0))
    if (amount > totalDue + 0.001) return [400, { error: `المبلغ أكبر من إجمالي المستحق (${totalDue})` }]
    let left = amount
    const plan = []
    for (const inv of open) {
      if (left <= 0.001) break
      const rem = invRemaining(inv)
      const apply = r2(Math.min(left, rem))
      plan.push({ id: inv.id, date: inv.date, owed: invOwed(inv), paidBefore: r2(inv.paidAmount || 0), remainingBefore: rem, apply, remainingAfter: r2(rem - apply), statusAfter: r2(rem - apply) <= 0.001 ? 'مدفوعة' : 'مدفوعة جزئياً' })
      left = r2(left - apply)
    }
    if (body.preview) return [200, { preview: true, amount, totalDue, allocations: plan }]
    const method = body.method === 'بنكي' ? 'بنكي' : 'نقدي'
    for (const p of plan) applyInvoicePayment(db.invoices.find((x) => x.id === p.id), p.apply, method, user, body.date)
    audit(user, 'تحصيل على الحساب', 'invoices', mrn)
    saveDb()
    return [200, { preview: false, amount, totalDue, allocations: plan }]
  }

  if (name === 'bill-allocate') {
    const supId = String(body.supId || '')
    const amount = r2(body.amount)
    if (!supId) return [400, { error: 'اختر المورد' }]
    if (!(amount > 0)) return [400, { error: 'اكتب مبلغاً صحيحاً' }]
    const open = db.purchases
      .filter((p) => p.supId === supId && p.billId && p.billStatus !== 'مدفوع' && billRemaining(p) > 0.001)
      .sort((a, b) => String(a.billDate || a.date).localeCompare(String(b.billDate || b.date)) || String(a.poId).localeCompare(String(b.poId)))
    if (!open.length) return [400, { error: 'لا توجد فواتير مفتوحة لهذا المورد' }]
    const totalDue = r2(open.reduce((s, p) => s + billRemaining(p), 0))
    if (amount > totalDue + 0.001) return [400, { error: `المبلغ أكبر من إجمالي المستحق (${totalDue})` }]
    let left = amount
    const plan = []
    for (const po of open) {
      if (left <= 0.001) break
      const rem = billRemaining(po)
      const apply = r2(Math.min(left, rem))
      plan.push({ id: po.billId, poId: po.poId, date: po.billDate || po.date, owed: r2(po.billTotal), paidBefore: r2(po.billTotal - rem), remainingBefore: rem, apply, remainingAfter: r2(rem - apply), statusAfter: r2(rem - apply) <= 0.001 ? 'مدفوع' : 'مدفوع جزئياً' })
      left = r2(left - apply)
    }
    if (body.preview) return [200, { preview: true, amount, totalDue, allocations: plan }]
    const method = body.method === 'بنكي' ? 'بنكي' : 'نقدي'
    for (const p of plan) applyBillPayment(db.purchases.find((x) => x.poId === p.poId), p.apply, method, body.date, body.ref, user)
    audit(user, 'سداد على الحساب', 'purchases', supId)
    saveDb()
    return [200, { preview: false, amount, totalDue, allocations: plan }]
  }

  if (name === 'po-send') {
    const po = db.purchases.find((x) => x.poId === body.poId)
    if (!po) return [404, { error: 'أمر الشراء غير موجود' }]
    if (po.status !== 'مسودة') return [400, { error: 'لا يمكن إرسال أمر بهذه الحالة' }]
    po.status = 'مرسل'
    po.sentAt = new Date().toISOString()
    saveDb()
    return [200, po]
  }

  if (name === 'po-receive') {
    const po = db.purchases.find((x) => x.poId === body.poId)
    if (!po) return [404, { error: 'أمر الشراء غير موجود' }]
    if (!['مرسل', 'مستلم جزئياً'].includes(po.status)) return [400, { error: 'لا يمكن الاستلام لهذا الأمر' }]
    const byLine = {}
    for (const l of body.lines || []) byLine[l.sku] = Math.max(0, parseInt(l.qty, 10) || 0)
    let moved = 0
    for (const line of po.lines || []) {
      const add = Math.min(byLine[line.sku] || 0, line.qty - (line.received || 0))
      if (add <= 0) continue
      const item = db.pharmacy.find((x) => x.sku === line.sku)
      if (!item) return [400, { error: `الصنف ${line.sku} غير موجود بالمخزون` }]
      item.qty += add
      item.updatedAt = new Date().toISOString()
      line.received = (line.received || 0) + add
      addMove(line.sku, line.name || item.name, add, `المورد: ${po.supName}`, locationName(item.location), 'purchase', po.poId, `استلام أمر شراء ${po.poId}`)
      moved += add
    }
    if (!moved) return [400, { error: 'لا توجد كميات جديدة للاستلام' }]
    po.status = (po.lines || []).every((l) => (l.received || 0) >= l.qty) ? 'مستلم' : 'مستلم جزئياً'
    po.lastReceiptAt = new Date().toISOString()
    saveDb()
    return [200, po]
  }

  if (name === 'po-bill') {
    const po = db.purchases.find((x) => x.poId === body.poId)
    if (!po) return [404, { error: 'أمر الشراء غير موجود' }]
    if (!['مستلم جزئياً', 'مستلم'].includes(po.status)) return [400, { error: 'استلم البضاعة أولاً قبل إنشاء الفاتورة' }]
    if (po.billId) return [400, { error: 'لهذا الأمر فاتورة مورد بالفعل' }]
    const billTotal = (po.lines || []).reduce((s, l) => s + (l.received || 0) * (Number(l.cost) || 0), 0)
    if (!billTotal) return [400, { error: 'لا توجد كميات مستلمة للفوترة' }]
    po.billId = 'BILL-' + po.poId.slice(3)
    po.billTotal = billTotal
    po.billDate = new Date().toISOString().slice(0, 10)
    po.billStatus = 'مفوتر'
    journalPoBill(po)
    saveDb()
    return [200, po]
  }

  if (name === 'bill-pay') {
    const po = db.purchases.find((x) => x.poId === body.poId)
    if (!po) return [404, { error: 'أمر الشراء غير موجود' }]
    if (!po.billId) return [400, { error: 'لا توجد فاتورة مورد على أمر الشراء' }]
    if (po.billStatus === 'مدفوع') return [400, { error: 'الفاتورة مسددة بالكامل' }]
    const total = Number(po.billTotal || 0)
    po.payments = Array.isArray(po.payments) ? po.payments : []
    const paidSoFar = po.payments.reduce((s, p) => s + Number(p.amount || 0), 0)
    const remaining = Math.round((total - paidSoFar) * 100) / 100
    const amount = Math.round((Number(body.amount || remaining)) * 100) / 100
    if (!(amount > 0)) return [400, { error: 'اكتب مبلغ سداد صحيح' }]
    if (amount > remaining + 0.001) return [400, { error: `المبلغ أكبر من المتبقي (${remaining})` }]
    const method = body.method === 'بنكي' ? 'بنكي' : 'نقدي'
    const payment = {
      payId: `PAY-${po.poId}-${po.payments.length + 1}`,
      date: body.date || new Date().toISOString().slice(0, 10),
      amount, method,
      ref: body.ref || '',
      by: user.name || user.username,
      at: new Date().toISOString(),
    }
    po.payments.push(payment)
    const paidNow = po.payments.reduce((s, p) => s + Number(p.amount || 0), 0)
    po.paidAmount = Math.round(paidNow * 100) / 100
    po.dueAmount = Math.round((total - paidNow) * 100) / 100
    po.billStatus = po.dueAmount <= 0.001 ? 'مدفوع' : 'مدفوع جزئياً'
    po.paidDate = payment.date
    journalBillPay(po, payment)
    audit(user, 'سداد مورد', 'purchases', po.poId)
    saveDb()
    return [200, po]
  }

  // فاتورة تذكرة سفر على الشركة — تُسجل كفاتورة مدينة على الشركة (بدون ضريبة) وتُرحّل على حساب 1130
  if (name === 'ticket-invoice') {
    const ticket = (db.tickets || []).find((x) => x.ticketId === body.ticketId)
    if (!ticket) return [404, { error: 'التذكرة غير موجودة' }]
    const emp = (db.employees || []).find((e) => e.empId === ticket.empId) || {}
    const amount = Math.round(Number(body.amount || 0) * 100) / 100
    if (!(amount > 0)) return [400, { error: 'اكتب قيمة التذكرة' }]
    const inv = {
      id: '', date: body.date || new Date().toISOString().slice(0, 10),
      mrn: ticket.empId, patientName: `شركة — تذكرة ${emp.name || ticket.empId}`,
      visitId: null, kind: 'شركة', insurer: null,
      lines: [{ label: `تذكرة سفر — ${emp.name || ticket.empId} (${ticket.ticketId}) ${ticket.from ? ticket.from + ' - ' + ticket.to : ''}`.trim(), qty: 1, price: amount }],
      subtotal: amount, vat: 0, total: amount, status: 'غير مدفوعة', companyBill: true, ticketId: ticket.ticketId,
    }
    assignId('invoices', inv)
    db.invoices.push(inv)
    postJournal('invoice', inv.id, `فاتورة تذكرة سفر — ${emp.name || ticket.empId} (${ticket.ticketId})`, inv.date, [
      { account: '1130', debit: amount, credit: 0, label: 'ذمم مدينة — الشركة (تذكرة سفر)' },
      { account: '4040', debit: 0, credit: amount, label: 'إيراد تذاكر سفر على الشركة' },
    ])
    ticket.invoiceId = inv.id
    ticket.cost = amount
    audit(user, 'فاتورة تذكرة سفر', 'tickets', ticket.ticketId)
    saveDb()
    return [200, { invoice: inv, ticket }]
  }

  return [400, { error: 'إجراء غير معروف' }]
}

// ------------------------------------------------------------------ router
// ---------------------------------------------------------- patient portal
const digits = (x) => String(x || '').replace(/\D/g, '').replace(/^0+/, '')

function getPortalPatient(req) {
  const cookie = req.headers.cookie || ''
  const m = cookie.match(/(?:^|;\s*)nc_portal=([a-f0-9]+)/)
  if (!m) return null
  const s = (db.portalSessions || {})[m[1]]
  if (!s || s.expires < Date.now()) return null
  return db.patients.find((p) => p.mrn === s.mrn) || null
}

// queue numbers for one doctor on one date: visits sorted by arrival time
function queueState(doctor, date) {
  const rows = db.visits
    .filter((v) => v.doctor === doctor && v.date === date)
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
  const serving = rows.find((v) => v.stage === 'جاري')
  const done = rows.filter((v) => v.stage === 'تم')
  return {
    rows,
    servingNo: serving ? rows.indexOf(serving) + 1 : (done.length ? rows.indexOf(done[done.length - 1]) + 1 : 0),
  }
}

function portalPayload(patient) {
  const phone = digits(patient.phone)
  const appointments = db.bookings
    .filter((b) => digits(b.phone) === phone || b.name === patient.name)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const visits = db.visits
    .filter((v) => v.mrn === patient.mrn)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const orders = db.orders
    .filter((o) => o.mrn === patient.mrn)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const invoices = db.invoices
    .filter((i) => i.mrn === patient.mrn)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const totals = {
    count: invoices.length,
    total: invoices.reduce((s, i) => s + (Number(i.total) || 0), 0),
    paid: invoices.filter((i) => i.status === 'مدفوعة').reduce((s, i) => s + (Number(i.total) || 0), 0),
    outstanding: invoices.filter((i) => i.status !== 'مدفوعة').reduce((s, i) => {
      if (i.insurer && i.insurer !== 'نقدي') {
        const copay = Number(i.patientShare) || (Number(i.total) - Math.round(Number(i.total) * (Number(i.coveragePct) || 80)) / 100)
        return s + copay
      }
      return s + (Number(i.total) || 0)
    }, 0),
  }
  // live queue: this patient's active visit (not done), newest first
  let queue = null
  const active = visits.find((v) => v.stage !== 'تم')
  if (active) {
    const { rows, servingNo } = queueState(active.doctor, active.date)
    const idx = rows.findIndex((v) => v.visitId === active.visitId)
    queue = {
      doctor: active.doctor, specialty: active.specialty, date: active.date,
      number: idx + 1, serving: servingNo,
      ahead: rows.slice(0, idx).filter((v) => v.stage !== 'تم').length,
      stage: active.stage,
    }
  } else {
    const upcoming = appointments.find((b) => b.status === 'مؤكد' && b.doctor)
    if (upcoming) queue = { pending: true, doctor: upcoming.doctor, specialty: upcoming.clinic, date: upcoming.date, time: upcoming.time }
  }
  return {
    profile: { name: patient.name, mrn: patient.mrn, phone: patient.phone, age: patient.age, gender: patient.gender, insurer: patient.insurer, nationalId: patient.nationalId },
    queue, appointments, visits, orders, invoices, totals,
    notifications: (db.notifications || []).filter((n) => n.mrn === patient.mrn).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 20),
  }
}

async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean) // ['api', ...]
  const user = getSessionUser(req)

  // public settings (no auth): what the website needs to render prices and identity
  if (url.pathname === '/api/public' && req.method === 'GET') {
    const s = getSettings()
    return send(res, 200, {
      clinicName: s.clinicName, brand: s.brand, tagline: s.tagline, phone: s.phone, email: s.email,
      address: s.address, currency: s.currency, vatRate: s.vatRate, country: s.country,
    })
  }

  // auth
  if (url.pathname === '/api/login' && req.method === 'POST') {
    const body = await readBody(req)
    const u = db.users.find((x) => x.username === String(body.username || '').trim().toLowerCase())
    if (!u || !verify(u, body.password)) return send(res, 401, { error: 'بيانات الدخول غير صحيحة' })
    if (u.active === false) return send(res, 403, { error: 'الحساب موقوف — راجع مدير النظام' })
    const token = newToken()
    db.sessions[token] = { username: u.username, expires: Date.now() + 7 * 864e5 }
    saveDb()
    return send(res, 200, { user: publicUser(u) }, {
      'Set-Cookie': `nc_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 86400}`,
    })
  }
  if (url.pathname === '/api/logout' && req.method === 'POST') {
    const cookie = req.headers.cookie || ''
    const m = cookie.match(/(?:^|;\s*)nc_session=([a-f0-9]+)/)
    if (m) { delete db.sessions[m[1]]; saveDb() }
    return send(res, 200, { ok: true }, { 'Set-Cookie': 'nc_session=; Path=/; HttpOnly; Max-Age=0' })
  }
  if (url.pathname === '/api/me' && req.method === 'GET') {
    return send(res, user ? 200 : 401, user ? { user: publicUser(user) } : { error: 'غير مسجل' })
  }

  // patient portal (public auth by mobile number — رقم الحجز اختياري للتوافق)
  if (url.pathname === '/api/portal/login' && req.method === 'POST') {
    const body = await readBody(req)
    const phone = digits(body.phone)
    if (phone.length < 7) return send(res, 400, { error: 'اكتب رقم الجوال كاملاً' })

    // حد بسيط لمحاولات الدخول من نفس الجهاز (حماية تجريبية)
    const ip = String((req.headers['x-forwarded-for'] || '').split(',')[0] || req.socket.remoteAddress || 'unknown').trim()
    const now = Date.now()
    if (!db.portalAttempts) db.portalAttempts = {}
    const rec = db.portalAttempts[ip] && now - db.portalAttempts[ip].since < 10 * 60 * 1000
      ? db.portalAttempts[ip]
      : { count: 0, since: now }
    if (rec.count >= 20) return send(res, 429, { error: 'محاولات دخول كثيرة من نفس الجهاز — جرّب بعد عشر دقائق' })
    const bump = () => { rec.count += 1; db.portalAttempts[ip] = rec; saveDb() }

    // كل الملفات المسجلة بنفس الجوال (الأهل يتشاركون نفس الرقم)
    const matches = db.patients.filter((x) => digits(x.phone) === phone)
    const wantedMrn = String(body.mrn || '').trim()
    const ref = String(body.ref || '').trim().toUpperCase()

    let patient = null
    if (wantedMrn) {
      patient = matches.find((x) => x.mrn === wantedMrn) || null
      if (!patient) { bump(); return send(res, 403, { error: 'الملف المختار لا يطابق رقم الجوال' }) }
    } else if (ref) {
      const booking = db.bookings.find((b) => String(b.ref).toUpperCase() === ref && digits(b.phone) === phone)
      if (!booking) { bump(); return send(res, 401, { error: 'رقم الحجز لا يطابق رقم الجوال' }) }
      patient = matches[0] || db.patients.find((x) => x.name === booking.name) || null
    } else if (matches.length === 1) {
      patient = matches[0]
    } else if (matches.length > 1) {
      // أكثر من ملف بنفس الرقم: نطلب اختيار المريض بدل تخمين الملف
      bump()
      return send(res, 200, {
        needPick: true,
        candidates: matches.slice(0, 12).map((x) => ({ mrn: x.mrn, name: x.name, nationalId: x.nationalId ? '****' + String(x.nationalId).slice(-4) : '' })),
      })
    }

    if (!patient) {
      bump()
      const booking = db.bookings.find((b) => digits(b.phone) === phone)
      return send(res, 404, {
        error: booking
          ? 'رقمك مسجل في حجز لكن ملف المريض لم يُنشأ بعد — راجع الاستقبال'
          : 'لا يوجد ملف مريض بهذا الرقم — تأكد من الرقم أو راجع الاستقبال',
      })
    }
    delete db.portalAttempts[ip]
    const token = newToken()
    db.portalSessions[token] = { mrn: patient.mrn, expires: Date.now() + 12 * 36e5 }
    saveDb()
    return send(res, 200, { name: patient.name, mrn: patient.mrn }, {
      'Set-Cookie': `nc_portal=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${12 * 3600}`,
    })
  }
  if (url.pathname === '/api/portal/logout' && req.method === 'POST') {
    const cookie = req.headers.cookie || ''
    const m = cookie.match(/(?:^|;\s*)nc_portal=([a-f0-9]+)/)
    if (m) { delete db.portalSessions[m[1]]; saveDb() }
    return send(res, 200, { ok: true }, { 'Set-Cookie': 'nc_portal=; Path=/; HttpOnly; Max-Age=0' })
  }
  if (url.pathname === '/api/portal/me' && req.method === 'GET') {
    const patient = getPortalPatient(req)
    if (!patient) return send(res, 401, { error: 'سجل الدخول أولاً' })
    return send(res, 200, portalPayload(patient))
  }

  // public writes (booking + contact forms)
  if (req.method === 'POST' && (url.pathname === '/api/c/bookings' || url.pathname === '/api/c/messages')) {
    const body = await readBody(req)
    const collection = parts[2]
    const row = { ...body, createdAt: new Date().toISOString() }
    if (collection === 'bookings' && !row.status) row.status = 'مؤكد'
    if (collection === 'bookings' && !row.reminder) row.reminder = 'مجدول'
    if (collection === 'messages') row.read = false
    assignId(collection, row)
    db[collection].push(row)
    if (collection === 'bookings') { ensureBookingPatient(row, user); notifyBooking(row) }
    audit(user, 'إضافة (من الموقع)', collection, rowId(collection, row))
    saveDb()
    return send(res, 200, row)
  }

  // actions
  if (parts[1] === 'a' && req.method === 'POST') {
    const name = parts[2]
    if (!user) return send(res, 401, { error: 'سجل الدخول أولاً' })
    if (!(ACTION_ROLES[name] || []).includes(user.role)) return send(res, 403, { error: 'غير مصرح' })
    const need = ACTION_PERM[name]
    if (need && !hasPerm(user.role, need[0], need[1])) return send(res, 403, { error: 'لا تملك صلاحية هذا الإجراء — راجع مدير النظام' })
    const [status, out] = runAction(name, await readBody(req), user)
    if (status < 300) audit(user, `إجراء: ${name}`, '', '', JSON.stringify(out && out.id ? { id: out.id } : {}))
    return send(res, status, out)
  }

  // reports
  if (url.pathname === '/api/reports' && req.method === 'GET') {
    if (!user) return send(res, 401, { error: 'سجل الدخول أولاً' })
    const sum = (rows, f) => rows.reduce((s, r) => s + (Number(r[f]) || 0), 0)
    const by = (rows, f) => rows.reduce((m, r) => { const k = r[f] || '—'; m[k] = (m[k] || 0) + 1; return m }, {})
    const sumBy = (rows, f, val) => rows.reduce((m, r) => { const k = r[f] || '—'; m[k] = (m[k] || 0) + (Number(r[val]) || 0); return m }, {})
    // أرقام قائمة الدخل من دفتر اليومية — نفس أرقام تقرير قائمة الدخل، حتى لا يختلف صافي الربح بين الشاشات
    const ledgerNet = (prefix) => db.journal.reduce((s, e) => s + (e.lines || []).reduce((x, l) => x + ((String(l.account || '').startsWith(prefix)) ? (Number(l.debit) || 0) - (Number(l.credit) || 0) : 0), 0), 0)
    const ledgerRevenue = -ledgerNet('4')
    const ledgerExpense = ledgerNet('5')
    return send(res, 200, {
      accounting: { revenue: ledgerRevenue, expenses: ledgerExpense, net: ledgerRevenue - ledgerExpense, basis: 'accrual' },
      revenue: {
        total: sum(db.invoices.filter((i) => i.status === 'مدفوعة'), 'total') + sum(db.invoices.filter((i) => i.status !== 'مدفوعة'), 'paidAmount'),
        outstanding: sum(db.invoices.filter((i) => i.status !== 'مدفوعة'), 'total') - sum(db.invoices.filter((i) => i.status !== 'مدفوعة'), 'paidAmount'),
        byKind: sumBy(db.invoices, 'kind', 'total'),
        byMonth: sumBy(db.invoices, 'date', 'total'),
      },
      visits: { count: db.visits.length, byDoctor: by(db.visits, 'doctor'), bySpecialty: by(db.visits, 'specialty'), byStage: by(db.visits, 'stage') },
      orders: { count: db.orders.length, byStatus: by(db.orders, 'status'), byType: by(db.orders, 'type') },
      pharmacy: { items: db.pharmacy.length, lowStock: db.pharmacy.filter((p) => p.qty <= 10).map((p) => ({ sku: p.sku, name: p.name, qty: p.qty })) },
      payroll: { byMonth: sumBy(db.payroll, 'month', 'net'), slips: db.payroll.length },
      patients: db.patients.length,
      bookings: { count: db.bookings.length, byStatus: by(db.bookings, 'status') },
    })
  }

  // generic collections
  if (parts[1] === 'c' && parts[2]) {
    const collection = parts[2]
    const id = parts[3] ? decodeURIComponent(parts[3]) : null
    if (!COLLECTIONS.includes(collection)) return send(res, 404, { error: 'غير موجود' })
    if (!user) return send(res, 401, { error: 'سجل الدخول أولاً' })

    if (req.method === 'GET') {
      if (!can(user, collection, false, 'view')) return send(res, 403, { error: 'غير مصرح' })
      let rows = db[collection]
      if (user.role === 'doctor') {
        // الطبيب يرى مرضاه فقط (حسب زياراته وحجوزاته) وملفه الوظيفي فقط
        const myMrns = new Set([
          ...(db.visits || []).filter((v) => v.doctor === user.name).map((v) => v.mrn),
          ...(db.bookings || []).filter((b) => b.doctor === user.name).map((b) => b.mrn),
        ].filter(Boolean))
        if (collection === 'patients') {
          rows = rows.filter((p) => myMrns.has(p.mrn))
        } else if (collection === 'invoices') {
          // الطبيب لا يرى فواتير إلا لمرضاه، والواجهة تخفي الجانب المالي أصلاً
          rows = rows.filter((i) => myMrns.has(i.mrn))
        } else if (collection === 'visits') {
          rows = rows.filter((v) => v.doctor === user.name)
        } else if (collection === 'employees') {
          rows = rows.filter((e) => e.empId === user.empId)
        } else if (collection === 'orders') {
          const mine = new Set((db.visits || []).filter((v) => v.doctor === user.name).map((v) => v.visitId))
          rows = rows.filter((o) => mine.has(o.visitId))
        } else if (['leaves', 'tickets', 'attendance', 'payroll', 'attlog'].includes(collection)) {
          rows = rows.filter((r) => r.empId === user.empId)
        } else if (collection === 'commissions') {
          rows = rows.filter((r) => r.doctor === user.name)
        }
      }
      if (user.role === 'employee') {
        if (['leaves', 'tickets', 'attendance', 'payroll'].includes(collection)) rows = rows.filter((r) => r.empId === user.empId)
        else if (collection === 'employees') rows = rows.filter((r) => r.empId === user.empId)
        else if (collection === 'commissions') {
          const me = db.employees.find((e) => e.empId === user.empId)
          rows = rows.filter((r) => me && r.doctor === me.name)
        }
      }
      if (collection === 'users') rows = rows.map(publicUserFull)
      if (id) {
        const row = rows.find((r) => String(rowId(collection, r)) === id)
        return row ? send(res, 200, row) : send(res, 404, { error: 'غير موجود' })
      }
      const filters = Object.fromEntries(url.searchParams.entries())
      return send(res, 200, rows.filter((r) => matches(r, filters)))
    }
    if (req.method === 'POST') {
      if (!can(user, collection, false, 'add')) return send(res, 403, { error: 'غير مصرح' })
      const bodyRow = await readBody(req)
      if (collection === 'users') {
        const username = String(bodyRow.username || '').trim().toLowerCase()
        if (!/^[a-z0-9._-]{3,}$/.test(username)) return send(res, 400, { error: 'اسم مستخدم غير صالح (حروف لاتينية وأرقام)' })
        if (db.users.some((u) => u.username === username)) return send(res, 400, { error: 'اسم المستخدم موجود بالفعل' })
        if (!bodyRow.password || String(bodyRow.password).length < 6) return send(res, 400, { error: 'كلمة المرور 6 أحرف على الأقل' })
        if (!(db.roles || []).some((r) => r.id === bodyRow.role)) return send(res, 400, { error: 'دور غير صالح' })
        const { salt, hash } = hashPassword(bodyRow.password)
        const nu = {
          username, salt, hash, role: bodyRow.role, name: String(bodyRow.name || username),
          empId: bodyRow.empId || null, active: true,
          inviteStatus: bodyRow.inviteStatus || null, invitedAt: bodyRow.invitedAt || null,
          createdAt: new Date().toISOString(),
        }
        db.users.push(nu)
        saveDb()
        return send(res, 200, publicUserFull(nu))
      }
      const row = { ...bodyRow, createdAt: new Date().toISOString() }
      if (user.role === 'employee') {
        if (!['leaves', 'tickets'].includes(collection)) return send(res, 403, { error: 'غير مصرح' })
        row.empId = user.empId
        const me = db.employees.find((e) => e.empId === user.empId)
        row.name = me ? me.name : user.name
        row.status = collection === 'leaves' ? 'قيد المراجعة' : 'مطلوبة'
        delete row.id
      }
      assignId(collection, row)
      db[collection].push(row)
      if (collection === 'invoices') journalInvoice(row)
      if (collection === 'expenses') journalExpense(row)
      if (collection === 'bookings') { ensureBookingPatient(row, user); notifyBooking(row) }
      if (collection === 'visits') notifyCheckin(row)
      audit(user, 'إضافة', collection, rowId(collection, row))
      saveDb()
      return send(res, 200, row)
    }
    if ((req.method === 'PATCH' || req.method === 'PUT') && id) {
      if (!can(user, collection, false, 'edit')) return send(res, 403, { error: 'غير مصرح' })
      const row = db[collection].find((r) => String(rowId(collection, r)) === id)
      if (!row) return send(res, 404, { error: 'غير موجود' })
      if (user.role === 'employee') {
        const patch = await readBody(req)
        const own = ['leaves', 'tickets'].includes(collection) && row.empId === user.empId
        if (!own || patch.status !== 'ملغاة' || !['قيد المراجعة', 'مطلوبة'].includes(row.status)) return send(res, 403, { error: 'غير مصرح' })
        row.status = 'ملغاة'
        row.updatedAt = new Date().toISOString()
        saveDb()
        return send(res, 200, row)
      }
      if (collection === 'users') {
        const patch = await readBody(req)
        if (patch.password) {
          if (String(patch.password).length < 6) return send(res, 400, { error: 'كلمة المرور 6 أحرف على الأقل' })
          const { salt, hash } = hashPassword(patch.password)
          row.salt = salt
          row.hash = hash
          delete patch.password
        }
        delete patch.username
        delete patch.salt
        delete patch.hash
        Object.assign(row, patch, { updatedAt: new Date().toISOString() })
        saveDb()
        return send(res, 200, publicUserFull(row))
      }
      const wasPaid = collection === 'invoices' && row.status === 'مدفوعة'
      const wasStage = collection === 'visits' ? row.stage : null
      const wasReminder = collection === 'bookings' ? row.reminder : null
      Object.assign(row, await readBody(req), { updatedAt: new Date().toISOString() })
      if (collection === 'invoices' && !wasPaid && row.status === 'مدفوعة') journalPayment(row)
      if (collection === 'visits' && wasStage !== 'تم' && row.stage === 'تم') notifyVisitDone(row)
      if (collection === 'bookings' && wasReminder !== 'تم الإرسال' && row.reminder === 'تم الإرسال') notifyReminder(row)
      audit(user, 'تعديل', collection, rowId(collection, row))
      saveDb()
      return send(res, 200, row)
    }
    if (req.method === 'DELETE' && id) {
      if (!can(user, collection, false, 'del')) return send(res, 403, { error: 'غير مصرح' })
      if (user.role === 'employee') return send(res, 403, { error: 'غير مصرح' })
      if (collection === 'roles') {
        const role = (db.roles || []).find((r) => r.id === id)
        if (role && role.system) return send(res, 400, { error: 'لا يمكن حذف دور أساسي' })
        if (db.users.some((u) => u.role === id)) return send(res, 400, { error: 'الدور مسند لمستخدمين — انقلهم لدور آخر أولاً' })
      }
      if (collection === 'users' && id === 'admin') return send(res, 400, { error: 'لا يمكن حذف حساب المدير' })
      const i = db[collection].findIndex((r) => String(rowId(collection, r)) === id)
      if (i < 0) return send(res, 404, { error: 'غير موجود' })
      db[collection].splice(i, 1)
      audit(user, 'حذف', collection, id)
      saveDb()
      return send(res, 200, { ok: true })
    }
    return send(res, 405, { error: 'method' })
  }

  return send(res, 404, { error: 'غير موجود' })
}

// ------------------------------------------------------------- static files
function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname)
  if (p === '/') p = '/index.html'
  const file = path.normalize(path.join(DIST_DIR, p))
  if (!file.startsWith(DIST_DIR)) return send(res, 403, 'forbidden')
  fs.readFile(file, (err, data) => {
    if (err) {
      // SPA fallback
      fs.readFile(path.join(DIST_DIR, 'index.html'), (e2, html) => {
        if (e2) return send(res, 503, 'الواجهة غير مبنية بعد — نفّذ: cd app && npm install && npm run build')
        send(res, 200, html, { 'Content-Type': 'text/html; charset=utf-8' })
      })
      return
    }
    send(res, 200, data, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' })
  })
}

// ------------------------------------------------------------------- boot
loadDb()
http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url).catch((e) => {
      console.error(e)
      if (!res.headersSent) send(res, 500, { error: 'خطأ في الخادم' })
    })
  } else {
    serveStatic(req, res, url)
  }
}).listen(PORT, HOST, () => {
  console.log(`${getSettings().clinicName || 'المجمع الطبي'} — يعمل الآن على http://localhost:${PORT}`)
})
