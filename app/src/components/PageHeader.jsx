export default function PageHeader({ eyebrow, title, subtitle, children }) {
  return (
    <section className="paper border-b border-primary/10">
      <div className="max-w-7xl mx-auto px-5 md:px-8 py-10 md:py-14">
        <div className="max-w-2xl rise">
          {eyebrow && <p className="text-secondary font-display font-bold text-sm">{eyebrow}</p>}
          <h1 className="font-display font-bold text-3xl md:text-5xl text-primary mt-2 leading-tight">{title}</h1>
          {subtitle && <p className="mt-4 text-[#15302b]/65 text-[15px] md:text-base leading-relaxed">{subtitle}</p>}
          {children && <div className="mt-6">{children}</div>}
        </div>
      </div>
    </section>
  )
}
