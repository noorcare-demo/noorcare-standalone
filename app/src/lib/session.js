// دور المستخدم الحالي — تستخدمه المكوّنات المشتركة (مثل ملف المريض) لإخفاء الأجزاء المالية عن الأطباء
let role = 'admin'
let name = ''

export function setSessionUser(u) {
  role = (u && u.role) || 'admin'
  name = (u && u.name) || ''
}

export function currentRole() { return role }
export function currentName() { return name }
export function isDoctor() { return role === 'doctor' }
