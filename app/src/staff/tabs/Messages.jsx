import { useEffect, useState } from 'react'
import { Mail } from 'lucide-react'
import { db } from '../../lib/api'
import { Card, Badge, Empty, Spinner } from '../ui'

export default function MessagesTab() {
  const [rows, setRows] = useState(null)
  const load = () => db.list('messages').then((r) => setRows(r.sort((a, b) => String(b.createdAt || b.sentAt).localeCompare(String(a.createdAt || a.sentAt))))).catch(() => setRows([]))
  useEffect(() => { load() }, [])

  if (!rows) return <Spinner />

  async function markRead(m) {
    if (m.status === 'مقروءة') return
    await db.update('messages', m.id || m._id, { status: 'مقروءة' }).catch(() => {})
    load()
  }

  return (
    <div className="space-y-4">
      <h2 className="font-display font-bold text-xl text-primary">رسائل الموقع <span className="text-sm text-primary/50">({rows.length})</span></h2>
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
    </div>
  )
}
