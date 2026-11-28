import type { ReactNode } from 'react'

interface CardProps {
  title?: string
  subtitle?: ReactNode
  action?: ReactNode
  className?: string
  bodyClassName?: string
  children: ReactNode
}

export const Card = ({ title, subtitle, action, className = '', bodyClassName = '', children }: CardProps) => (
  <section className={`flex min-w-0 flex-col rounded-md border border-line bg-white ${className}`}>
    {title && (
      <header className="flex min-h-11 items-center justify-between gap-3 border-b border-line px-4 py-2">
        <div className="min-w-0">
          <h2 className="truncate text-[13.5px] font-semibold text-navy-900">{title}</h2>
          {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </header>
    )}
    <div className={`min-w-0 flex-1 p-4 ${bodyClassName}`}>{children}</div>
  </section>
)

/** One or two lines of context under a chart. Keep it to what the chart can't show. */
export const ChartNote = ({ children }: { children: ReactNode }) => (
  <p className="mt-3 text-xs leading-relaxed text-slate-500">{children}</p>
)
