import { ArrowUpRight, Menu, Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAsync } from '../../hooks/useAsync'
import { ApiError, api } from '../../services/api'
import { formatNumber } from '../../utils/format'
import { NAV_ITEMS } from './navigation'

interface TopbarProps {
  onOpenMenu: () => void
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

const GlobalSearch = () => {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const wrapper = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  // "/" focuses search, Escape leaves it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && !isTyping(e.target)) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    const onClick = (e: MouseEvent) => {
      if (wrapper.current && !wrapper.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [])

  const pageMatches = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return []
    return NAV_ITEMS.filter((item) => `${item.label} ${item.keywords}`.toLowerCase().includes(term))
  }, [query])

  const go = (path: string) => {
    navigate(path)
    setOpen(false)
    setQuery('')
    input.current?.blur()
  }

  const searchDataset = (event?: FormEvent) => {
    event?.preventDefault()
    const term = query.trim()
    if (term) go(`/dataset?search=${encodeURIComponent(term)}`)
  }

  return (
    <div ref={wrapper} className="relative w-full max-w-md">
      <form onSubmit={searchDataset} role="search">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
        <input
          ref={input}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => e.key === 'Escape' && (setOpen(false), e.currentTarget.blur())}
          placeholder="Search pages or records"
          aria-label="Search"
          className="h-8 w-full rounded border border-line bg-surface pr-8 pl-8 text-[13px] text-navy-900 placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:outline-none"
        />
        <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-line bg-white px-1.5 font-mono text-[10px] text-slate-400">/</kbd>
      </form>
      {open && query.trim() && (
        <div className="absolute top-full right-0 left-0 z-50 mt-1 overflow-hidden rounded border border-line bg-white py-1 text-[13px] shadow-md">
          {pageMatches.map((item) => (
            <button key={item.to} type="button" onClick={() => go(item.to)} className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-navy-900 hover:bg-surface">
              <item.icon className="h-3.5 w-3.5 text-slate-400" aria-hidden /> {item.label}
            </button>
          ))}
          <button type="button" onClick={() => searchDataset()} className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-navy-900 hover:bg-surface">
            <Search className="h-3.5 w-3.5 text-slate-400" aria-hidden />
            <span className="truncate">
              Records matching <span className="font-mono">{query.trim()}</span>
            </span>
          </button>
        </div>
      )}
    </div>
  )
}

const ApiStatus = () => {
  const summary = useAsync(() => api.datasetSummary())
  const offline = summary.error instanceof ApiError && summary.error.status === 0
  const status = summary.error
    ? { dot: 'bg-risk', text: offline ? 'API offline' : 'Dataset missing' }
    : summary.loading
      ? { dot: 'bg-slate-300', text: 'Connecting' }
      : { dot: 'bg-ok', text: `${formatNumber(summary.data!.n_records)} rows` }

  return (
    <span className="hidden items-center gap-2 font-mono text-xs whitespace-nowrap text-slate-600 sm:flex" title={summary.error?.message}>
      <span className={`h-2 w-2 rounded-full ${status.dot}`} />
      {status.text}
    </span>
  )
}

export const Topbar = ({ onOpenMenu }: TopbarProps) => (
  <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-white px-4 sm:px-6">
    <button type="button" onClick={onOpenMenu} className="rounded p-1.5 text-navy-900 hover:bg-surface lg:hidden" aria-label="Open navigation">
      <Menu className="h-5 w-5" />
    </button>
    <GlobalSearch />
    <div className="ml-auto flex items-center gap-5">
      <ApiStatus />
      <a href="/api/docs" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs whitespace-nowrap text-slate-600 hover:text-navy-900">
        API docs <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
      </a>
    </div>
  </header>
)
