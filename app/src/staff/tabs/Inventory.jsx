import { useEffect, useMemo, useState } from 'react'
import { Boxes, MapPin, ArrowDownLeft, ArrowUpRight, AlertTriangle } from 'lucide-react'
import { db } from '../../lib/api'
import ListToolbar, { applyFilters } from '../ListToolbar'
import { Card, Empty, Spinner, TableWrap, Th, Td, money } from '../ui'

const LOW = 10

export default function InventoryTab() {
  const [items, setItems] = useState(null)
  const [locations, setLocations] = useState([])
  const [moves, setMoves] = useState([])
  const [view, setView] = useState('stock')
  const [q, setQ] = useState('')
  const [f, setF] = useState({})

  useEffect(() => {
    Promise.all([db.list('pharmacy'), db.list('locations'), db.list('moves')])
      .then(([ph, loc, mv]) => {
        setItems(ph.sort((a, b) => a.sku.localeCompare(b.sku)))
        setLocations(loc.sort((a, b) => a.locId.localeCompare(b.locId)))
        setMoves(mv.sort((a, b) => b.mvId.localeCompare(a.mvId)))
      })
      .catch(() => setItems([]))
  }, [])

  const locName = (id) => (locations.find((l) => l.locId === id) || {}).name || '—'

  const stats = useMemo(() => {
    if (!items) return null
    const totalValue = items.reduce((s, p) => s + p.qty * (p.cost || 0), 0)
    const low = items.filter((p) => p.qty <= LOW)
    const byLoc = locations.map((l) => {
      const inLoc = items.filter((p) => p.location === l.locId)
      return { ...l, count: inLoc.length, units: inLoc.reduce((s, p) => s + p.qty, 0), value: inLoc.reduce((s, p) => s + p.qty * (p.cost || 0), 0) }
    })
    return { totalValue, low, byLoc }
  }, [items, locations])

  if (!items || !stats) return <Spinner />
  const shownItems = applyFilters(items, q, f, (p) => `${p.sku || ''} ${p.name || ''} ${p.barcode || ''} ${p.category || ''} ${p.location || ''}`)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl text-primary">المخزون <span className="text-sm text-primary/50">({items.length} صنف)</span></h2>
        <div className="flex gap-1.5">
          <button onClick={() => setView('stock')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${view === 'stock' ? 'bg-primary text-white' : 'bg-primary/6 text-primary/70 hover:bg-primary/12'}`}>الأرصدة والقيمة</button>
          <button onClick={() => setView('moves')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${view === 'moves' ? 'bg-primary text-white' : 'bg-primary/6 text-primary/70 hover:bg-primary/12'}`}>حركات المخزون ({moves.length})</button>
        </div>
      </div>

      <ListToolbar
        page="moves"
        q={q} setQ={setQ} placeholder="ابحث بالصنف أو الكود أو الباركود"
        filters={[{ key: 'category', options: [...new Set(items.map((p) => p.category).filter(Boolean))] }]}
        value={f} onChange={(k, v) => (k ? setF({ ...f, [k]: v }) : setF({}))}
        chips={[
          { label: 'كل الأصناف', active: !f.category, onClick: () => setF({}) },
          { label: `منخفض (${stats.low.length})`, active: false, onClick: () => setQ('') },
        ]}
        exportName={`inventory-${new Date().toISOString().slice(0, 10)}`} exportTitle="المخزون"
        exportHeaders={['الكود', 'الصنف', 'الفئة', 'الباركود', 'الموقع', 'الرصيد', 'التكلفة', 'قيمة الرصيد']}
        exportRows={shownItems.map((p) => [p.sku, p.name, p.category || '', p.barcode || '', p.location || '', p.qty, p.cost || '', (Number(p.qty || 0) * Number(p.cost || 0)).toFixed(2)])}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">قيمة المخزون (رصيد × تكلفة)</div><div className="font-display font-bold text-primary text-lg">{money(stats.totalValue)}</div></Card>
        <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">إجمالي الوحدات</div><div className="font-display font-bold text-primary text-lg">{items.reduce((s, p) => s + p.qty, 0).toLocaleString('en-US')}</div></Card>
        <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">المواقع / الأرفف</div><div className="font-display font-bold text-primary text-lg">{locations.length}</div></Card>
        <Card className="p-3 text-center"><div className="text-[11px] text-primary/50 font-bold">أصناف منخفضة</div><div className={`font-display font-bold text-lg ${stats.low.length ? 'text-amber-700' : 'text-emerald-700'}`}>{stats.low.length}</div></Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        {stats.byLoc.map((l) => (
          <Card key={l.locId} className="p-3">
            <div className="flex items-center gap-2 text-primary font-bold text-sm"><MapPin size={14} /> {l.name}</div>
            <div className="text-xs text-primary/60 mt-1">{l.count} صنف · {l.units.toLocaleString('en-US')} وحدة</div>
            <div className="font-display font-bold text-secondary mt-1">{money(l.value)}</div>
          </Card>
        ))}
      </div>

      {stats.low.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-sm text-amber-800 flex items-center gap-2">
          <AlertTriangle size={16} /> مخزون منخفض: {stats.low.map((p) => `${p.name} (${p.qty})`).join('، ')}
        </div>
      )}

      {view === 'stock' ? (
        <Card>
          <TableWrap>
            <thead><tr className="border-b border-primary/10 bg-primary/3">
              <Th>الكود</Th><Th>الصنف</Th><Th>الفئة</Th><Th>الموقع / الرف</Th><Th>الرصيد المتاح</Th><Th>تكلفة الوحدة</Th><Th>سعر البيع</Th><Th>قيمة المخزون</Th>
            </tr></thead>
            <tbody>
              {shownItems.map((p) => (
                <tr key={p.sku} className={`border-b border-primary/5 hover:bg-primary/2 ${p.qty <= LOW ? 'bg-amber-50/40' : ''}`}>
                  <Td className="font-mono text-xs">{p.sku}</Td>
                  <Td className="font-bold">{p.name}</Td>
                  <Td>{p.category}</Td>
                  <Td className="text-xs">{locName(p.location)}</Td>
                  <Td><span className={`font-bold ${p.qty <= LOW ? 'text-amber-700' : ''}`}>{p.qty}</span></Td>
                  <Td>{money(p.cost)}</Td>
                  <Td>{money(p.price)}</Td>
                  <Td className="font-bold text-secondary">{money(p.qty * (p.cost || 0))}</Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          {items.length === 0 && <Empty />}
        </Card>
      ) : (
        <Card>
          <TableWrap>
            <thead><tr className="border-b border-primary/10 bg-primary/3">
              <Th>المرجع</Th><Th>التاريخ</Th><Th>الصنف</Th><Th>الكمية</Th><Th>من</Th><Th>إلى</Th><Th>البيان</Th>
            </tr></thead>
            <tbody>
              {moves.map((m) => (
                <tr key={m.mvId} className="border-b border-primary/5 hover:bg-primary/2">
                  <Td className="font-mono text-xs">{m.mvId}</Td>
                  <Td dir="ltr" className="text-start">{m.date}</Td>
                  <Td className="font-bold">{m.name} <span className="font-mono text-[10px] text-primary/40">{m.sku}</span></Td>
                  <Td>
                    <span className={`inline-flex items-center gap-1 font-bold ${m.qty >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                      {m.qty >= 0 ? <ArrowDownLeft size={13} /> : <ArrowUpRight size={13} />} {m.qty >= 0 ? `+${m.qty}` : m.qty}
                    </span>
                  </Td>
                  <Td className="text-xs">{m.from}</Td>
                  <Td className="text-xs">{m.to}</Td>
                  <Td className="text-xs text-primary/60">{m.note || m.refId}</Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          {moves.length === 0 && <Empty text="لا توجد حركات مخزون بعد" />}
        </Card>
      )}
      <div className="text-[11px] text-primary/40 flex items-center gap-1.5"><Boxes size={13} /> الاستلام من أوامر الشراء بيضيف للمخزون تلقائياً، والصرف من الصيدلية بيخصم منه — وكل حركة مسجلة هنا.</div>
    </div>
  )
}
