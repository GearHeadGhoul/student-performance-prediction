import type { ReactNode } from 'react'

/** A ruled heading between groups of cards, with an optional note on the right. */
export const Section = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="mt-8 mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-2">
    <h2 className="text-[15px] font-semibold text-navy-900">{title}</h2>
    {children && <p className="text-xs text-slate-500">{children}</p>}
  </div>
)
