import { X } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import { formatNumber } from '../../utils/format'
import { NAV_ITEMS } from './navigation'

interface SidebarProps {
  open: boolean
  onClose: () => void
}

const Mark = () => (
  <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden>
    <rect x="2" y="11" width="3.5" height="7" rx="0.5" fill="#8ba6e0" />
    <rect x="8.25" y="6" width="3.5" height="12" rx="0.5" fill="#b7c8ee" />
    <rect x="14.5" y="2" width="3.5" height="16" rx="0.5" fill="#fff" />
  </svg>
)

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

/** What the backend is serving right now. Each line is omitted until its request succeeds. */
const BuildInfo = () => {
  const summary = useAsync(() => api.datasetSummary())
  const metrics = useAsync(() => api.modelMetrics())
  const rows: [string, string][] = []
  if (summary.data) rows.push(['data', `${formatNumber(summary.data.n_records)} rows`])
  if (metrics.data) {
    rows.push(['exam', metrics.data.regression.selected_model])
    rows.push(['placement', metrics.data.classification.selected_model])
    rows.push(['trained', formatDate(metrics.data.trained_at)])
  }
  if (!rows.length) return null

  return (
    <dl className="mx-3 mb-4 space-y-1 border-t border-white/10 px-2 pt-4 font-mono text-[11px] leading-snug">
      {rows.map(([k, v]) => (
        <div key={k} className="flex gap-2">
          <dt className="w-[4.25rem] shrink-0 text-slate-500">{k}</dt>
          <dd className="min-w-0 text-slate-300">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export const Sidebar = ({ open, onClose }: SidebarProps) => (
  <>
    <div
      className={`fixed inset-0 z-30 bg-navy-950/50 transition-opacity lg:hidden ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      onClick={onClose}
      aria-hidden
    />
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex w-56 flex-col bg-navy-900 text-white transition-transform duration-200 lg:translate-x-0 ${
        open ? 'translate-x-0' : '-translate-x-full'
      }`}
      aria-label="Main navigation"
    >
      <div className="flex h-14 items-center gap-2.5 px-5">
        <Mark />
        <p className="text-[13.5px] leading-tight font-semibold">
          Student performance
          <span className="block text-[11px] font-normal text-slate-400">prediction</span>
        </p>
        <button type="button" onClick={onClose} className="ml-auto rounded p-1 text-white/70 hover:bg-white/10 lg:hidden" aria-label="Close navigation">
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="mt-3 flex-1 space-y-0.5 px-3">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={onClose}
            className={({ isActive }) =>
              `flex h-8 items-center gap-2.5 rounded px-2.5 text-[13.5px] transition-colors ${
                isActive ? 'bg-white/10 font-medium text-white' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>

      <BuildInfo />
    </aside>
  </>
)
