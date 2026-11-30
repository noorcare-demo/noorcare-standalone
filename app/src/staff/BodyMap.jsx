// مخطط جسم تفاعلي — تُختار منطقة الأشعة بالضغط على الجزء
export const BODY_ZONES = [
  { part: 'الرأس', el: 'circle', cx: 100, cy: 30, r: 22 },
  { part: 'الرقبة', el: 'rect', x: 92, y: 52, width: 16, height: 18, rx: 6 },
  { part: 'الصدر', el: 'rect', x: 64, y: 74, width: 72, height: 82, rx: 20 },
  { part: 'البطن والحوض', el: 'rect', x: 66, y: 160, width: 68, height: 50, rx: 18 },
  { part: 'الحوض', el: 'rect', x: 70, y: 214, width: 60, height: 32, rx: 14 },
  { part: 'الكتف', el: 'circle', cx: 53, cy: 84, r: 14 },
  { part: 'الكتف', el: 'circle', cx: 147, cy: 84, r: 14 },
  { part: 'الذراع', el: 'rect', x: 33, y: 102, width: 17, height: 66, rx: 8.5 },
  { part: 'الذراع', el: 'rect', x: 150, y: 102, width: 17, height: 66, rx: 8.5 },
  { part: 'اليد', el: 'circle', cx: 41.5, cy: 184, r: 11 },
  { part: 'اليد', el: 'circle', cx: 158.5, cy: 184, r: 11 },
  { part: 'الساق', el: 'rect', x: 72, y: 252, width: 23, height: 94, rx: 11 },
  { part: 'الساق', el: 'rect', x: 105, y: 252, width: 23, height: 94, rx: 11 },
  { part: 'الركبة', el: 'circle', cx: 83.5, cy: 298, r: 13 },
  { part: 'الركبة', el: 'circle', cx: 116.5, cy: 298, r: 13 },
  { part: 'القدم', el: 'ellipse', cx: 82, cy: 386, rx: 15, ry: 9 },
  { part: 'القدم', el: 'ellipse', cx: 118, cy: 386, rx: 15, ry: 9 },
  { part: 'العمود الفقري', el: 'rect', x: 95, y: 74, width: 10, height: 170, rx: 5 },
]

export const BODY_PARTS = [...new Set(BODY_ZONES.map((z) => z.part))]

export default function BodyMap({ value, onChange, xray = false, height = 340 }) {
  const clickable = typeof onChange === 'function'
  const fill = (z) => {
    const sel = z.part === value
    if (xray) return sel ? 'rgba(228,240,255,0.95)' : 'rgba(150,180,240,0.07)'
    return sel ? '#0e5c4f' : 'rgba(14,92,79,0.08)'
  }
  const stroke = (z) => (z.part === value ? (xray ? '#e4f0ff' : '#0e5c4f') : xray ? 'rgba(150,180,240,0.3)' : 'rgba(14,92,79,0.4)')
  return (
    <svg viewBox="0 0 200 420" style={{ height, maxWidth: '100%', display: 'block', margin: '0 auto' }} role="img" aria-label="مخطط الجسم">
      {xray && (
        <defs>
          <filter id="xglow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
      )}
      {BODY_ZONES.map((z, i) => {
        const Tag = z.el
        const { part, el, ...geo } = z
        return (
          <Tag key={i} {...geo}
            fill={fill(z)} stroke={stroke(z)} strokeWidth={z.part === value ? 2 : 1.2}
            filter={xray && z.part === value ? 'url(#xglow)' : undefined}
            onClick={clickable ? () => onChange(part) : undefined}
            style={clickable ? { cursor: 'pointer', transition: 'fill .15s' } : { transition: 'fill .15s' }}
            onMouseEnter={clickable ? (e) => { if (part !== value) e.target.style.fill = xray ? 'rgba(150,180,240,0.25)' : 'rgba(14,92,79,0.22)' } : undefined}
            onMouseLeave={clickable ? (e) => { e.target.style.fill = '' } : undefined}
          >
            <title>{part}</title>
          </Tag>
        )
      })}
    </svg>
  )
}
