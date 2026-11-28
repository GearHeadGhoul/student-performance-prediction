import type { ReactNode } from 'react'
import { Skeleton } from './StateViews'

interface StatProps {
  label: string
  value: ReactNode
  detail?: ReactNode
  loading?: boolean
}

/** A row of numbers sharing one border, split by hairlines. */
const COLS = {
  3: 'sm:grid-cols-3',
  4: 'grid-cols-2 lg:grid-cols-4',
  6: 'grid-cols-2 md:grid-cols-3 xl:grid-cols-6',
} as const

export const StatGroup = ({ children, cols = 4 }: { children: ReactNode; cols?: keyof typeof COLS }) => (
  <div className={`grid gap-px overflow-hidden rounded-md border border-line bg-line ${COLS[cols]}`}>
    {children}
  </div>
)

export const Stat = ({ label, value, detail, loading }: StatProps) => (
  <div className="min-w-0 bg-white px-4 py-3.5">
    <p className="truncate text-xs text-slate-500">{label}</p>
    {loading ? (
      <Skeleton className="mt-1.5 h-7 w-24" />
    ) : (
      <p className="tabular mt-0.5 font-mono text-[22px] leading-tight font-medium text-navy-900">{value}</p>
    )}
    {detail && !loading && <p className="mt-1 truncate text-xs text-slate-500">{detail}</p>}
  </div>
)
