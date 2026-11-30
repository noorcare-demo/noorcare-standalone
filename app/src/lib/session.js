// دور المستخدم الحالي — تستخدمه المكوّنات المشتركة (مثل ملف المريض) لإخفاء الأجزاء المالية عن الأطباء
let role = 'admin'
let name = ''
let perms = null

export function setSessionUser(u) {
  role = (u && u.role) || 'admin'
  name = (u && u.name) || ''
  perms = (u && u.perms) || null
}

export function currentRole() { return role }
export function currentName() { return name }
export function isDoctor() { return role === 'doctor' }

// هل يملك الدور الحالي صلاحية إجراء على صفحة؟ (تُطبَّق أيضاً على الخادم)
export function can(action, page) {
  if (!perms) return true
  const set = perms[page] || perms['*']
  return !!(set && set[action])
}
