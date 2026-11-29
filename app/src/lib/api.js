// عميل واجهة الـ API المحلية — يستبدل طبقة بيانات واكا بالكامل.
async function req(method, url, body) {
  const res = await fetch(url, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  let data = null
  try { data = await res.json() } catch { /* empty */ }
  if (!res.ok) {
    const err = new Error((data && data.error) || `خطأ ${res.status}`)
    err.status = res.status
    throw err
  }
  return data
}

export const auth = {
  me: () => req('GET', '/api/me'),
  login: (username, password) => req('POST', '/api/login', { username, password }),
  logout: () => req('POST', '/api/logout'),
}

export const db = {
  list: (collection, filters) => {
    const qs = filters
      ? '?' + new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString()
      : ''
    return req('GET', `/api/c/${collection}${qs}`)
  },
  get: (collection, id) => req('GET', `/api/c/${collection}/${encodeURIComponent(id)}`),
  insert: (collection, row) => req('POST', `/api/c/${collection}`, row),
  update: (collection, id, patch) => req('PATCH', `/api/c/${collection}/${encodeURIComponent(id)}`, patch),
  remove: (collection, id) => req('DELETE', `/api/c/${collection}/${encodeURIComponent(id)}`),
  action: (name, payload) => req('POST', `/api/a/${name}`, payload),
  reports: () => req('GET', '/api/reports'),
}
