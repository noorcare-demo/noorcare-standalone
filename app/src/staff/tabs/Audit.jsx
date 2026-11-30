import { db } from '../../lib/api'
import { Card, Empty, Spinner, useAsync, TableWrap, Th, Td } from '../ui'
import { ScrollText } from 'lucide-react'

const ACTION_BADGE = {
  'إضافة': 'bg-emerald-50 text-emerald-700',
  'تعديل': 'bg-sky-50 text-sky-700',
  'حذف': 'bg-red-50 text-red-600',
}

export default function AuditTab() {
  const { loading, data, error } = useAsync(() => db.list('audit'), [])
  if (loading) return <Spinner />
  if (error) return <Empty text={error.message} />
  const rows = [...data].reverse().slice(0, 300)

  return (
    <div className="space-y-4">
      <h2 className="font-display font-bold text-primary text-lg flex items-center gap-2">
        <ScrollText size={20} /> سجل التدقيق
        <span className="text-xs text-primary/40 font-semibold">كل إضافة وتعديل وحذف وإجراء على النظام (آخر 300)</span>
      </h2>
      <Card>
        <TableWrap>
          <thead><tr><Th>الوقت</Th><Th>المستخدم</Th><Th>الإجراء</Th><Th>القسم</Th><Th>السجل</Th></tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id} className="border-t border-primary/6">
                <Td className="text-xs text-primary/50 whitespace-nowrap">{String(a.at).replace('T', ' ').slice(0, 19)}</Td>
                <Td className="font-bold text-primary">{a.name || a.user}</Td>
                <Td>
                  <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${ACTION_BADGE[a.action] || 'bg-violet-50 text-violet-700'}`}>{a.action}</span>
                </Td>
                <Td>{a.collection || '—'}</Td>
                <Td className="font-mono text-xs">{a.rowId || '—'}</Td>
              </tr>
            ))}
            {rows.length === 0 && <tr><Td className="text-center text-primary/40 py-8" colSpan={5}>لا توجد حركات مسجلة بعد — تُسجل تلقائيًا مع أول تعديل</Td></tr>}
          </tbody>
        </TableWrap>
      </Card>
    </div>
  )
}
