import { useEffect, useState } from 'react'
import { Mail, MessageCircle, Bell, Megaphone, Eye, CreditCard, FlaskConical, CalendarCheck, LogIn, FileCheck } from 'lucide-react'
import { db } from '../../lib/api'
import { Card, Badge, Empty, Spinner } from '../ui'

const STEP_ICON = { 'تأكيد الحجز': CalendarCheck, 'تذكير بالموعد': Bell, 'تسجيل الوصول': LogIn, 'انتهاء الزيارة': FileCheck, 'نتيجة جاهزة': FlaskConical, 'استلام دفعة': CreditCard }
const TABS = ['إشعارات المرضى', 'رسائل الموقع']

export default function MessagesTab() {
  const [tab, setTab] = useState(TABS[0])
  const [rows, setRows] = useState(null)
  const [notifs, setNotifs] = useState(null)
  const load = () => {
    db.list('messages').then((r) => setRows(r.sort((a, b) => String(b.createdAt || b.sentAt).localeCompare(String(a.createdAt || a.sentAt))))).catch(() => setRows([]))
    db.list('notifications').then((r) => setNotifs(r.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))))).catch(() => setNotifs([]))
  }
  useEffect(() => { load() }, [])

  if (!rows || !notifs) return <Spinner />

  async function markRead(m) {
    if (m.status === 'مقروءة') return
    await db.update('messages', m.id || m._id, { status: 'مقروءة' }).catch(() => {})
    load()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">الرسائل والإشعارات</h2>
        <div className="flex rounded-xl overflow-hidden border border-primary/15">
          {TABS.map((t) => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-4 py-2 text-sm font-bold transition ${tab === t ? 'bg-primary text-white' : 'bg-white text-primary/60 hover:bg-primary/5'}`}>
              {t === TABS[0] ? `إشعارات المرضى (${notifs.length})` : `رسائل الموقع (${rows.length})`}
            </button>
          ))}
        </div>
      </div>

      {tab === TABS[0] ? (
        <>
          <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 font-bold flex items-center gap-1.5">
            <Megaphone size={13} /> سجل محاكاة — كل خطوة في رحلة المريض (حجز، وصول، انتهاء زيارة، نتائج، تحصيل) تسجّل الرسالة التي تُرسل للمريض واتساب/بريد. لا تُرسل رسائل فعلية.
          </div>
          {notifs.length === 0 ? <Card><Empty text="لا توجد إشعارات بعد — تظهر هنا مع كل حجز أو زيارة أو تحصيل" /></Card> : (
            <div className="space-y-2">
              {notifs.map((n) => {
                const Icon = STEP_ICON[n.step] || Bell
                return (
                  <Card key={n.id} className="p-4">
                    <div className="flex items-start gap-3 flex-wrap">
                      <div className={`w-9 h-9 rounded-xl grid place-items-center shrink-0 ${n.channel === 'واتساب' ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'}`}>
                        {n.channel === 'واتساب' ? <MessageCircle size={16} /> : <Mail size={16} />}
                      </div>
                      <div className="flex-1 min-w-[180px]">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm">{n.patientName}</span>
                          <Badge>{n.step}</Badge>
                          <span className="text-[10px] text-primary/40" dir="ltr">{n.phone}</span>
                        </div>
                        <div className="text-sm text-primary/75 mt-1.5 leading-relaxed">{n.text}</div>
                      </div>
                      <div className="text-start shrink-0">
                        <Badge>{n.channel}</Badge>
                        <div className="text-[10px] text-primary/40 mt-1" dir="ltr">{String(n.createdAt || '').slice(0, 16).replace('T', ' ')}</div>
                        {n.ref && <div className="text-[10px] text-primary/30" dir="ltr">{n.ref}</div>}
                        <div className="text-[9px] text-amber-600 font-bold mt-0.5">محاكاة</div>
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      ) : (
        <>
          {rows.length === 0 ? <Card><Empty text="لا توجد رسائل بعد — رسائل نموذج «تواصل معنا» تصل هنا" /></Card> : (
            <div className="space-y-2">
              {rows.map((m) => (
                <Card key={m.id} className={`p-4 cursor-pointer hover:border-primary/25 transition ${m.status !== 'مقروءة' ? 'border-s-4 border-s-sky-400' : ''}`}>
                  <div className="flex items-center gap-3 flex-wrap" onClick={() => markRead(m)}>
                    <div className="w-9 h-9 rounded-xl bg-primary/8 text-primary grid place-items-center shrink-0"><Mail size={16} /></div>
                    <div className="flex-1 min-w-[160px]">
                      <div className="font-bold text-sm">{m.name} <span className="text-primary/40 font-normal text-xs" dir="ltr">{m.email}</span></div>
                      <div className="text-sm text-primary/75 mt-1 leading-relaxed">{m.message}</div>
                    </div>
                    <div className="text-start">
                      <Badge>{m.status || 'جديدة'}</Badge>
                      <div className="text-[10px] text-primary/40 mt-1" dir="ltr">{String(m.sentAt || m.createdAt || '').slice(0, 16).replace('T', ' ')}</div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
