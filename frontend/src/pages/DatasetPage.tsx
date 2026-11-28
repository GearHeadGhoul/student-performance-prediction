import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Download, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AsyncBoundary } from '../components/ui/AsyncBoundary'
import { Card } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { PlacementBadge } from '../components/ui/RiskBadge'
import { Stat, StatGroup } from '../components/ui/Stat'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateViews'
import { columnLabel, NUMERIC_COLUMNS } from '../config/features'
import { useAsync } from '../hooks/useAsync'
import { api } from '../services/api'
import type { DatasetQuery, NumericColumn, PlacementStatus, SortOrder } from '../types'
import { formatNumber } from '../utils/format'

const PAGE_SIZES = [10, 25, 50, 100]

const useDebounced = <T,>(value: T, ms: number): T => {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return debounced
}

const SortIcon = ({ active, order }: { active: boolean; order: SortOrder }) => {
  if (!active) return <ArrowUpDown className="h-3.5 w-3.5 opacity-40" aria-hidden />
  return order === 'asc' ? <ArrowUp className="h-3.5 w-3.5" aria-hidden /> : <ArrowDown className="h-3.5 w-3.5" aria-hidden />
}

const ColumnsAndStats = () => {
  const summary = useAsync(() => api.datasetSummary())
  const stats = useAsync(() => api.statistics())

  return (
    <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,5fr)]">
      <Card title="Columns">
        <AsyncBoundary state={summary}>
          {(s) => (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500">
                <tr><th className="pb-2 font-medium">Column</th><th className="pb-2 font-medium">Type</th><th className="pb-2 font-medium">Role</th><th className="pb-2 text-right font-medium">Missing</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {s.columns.map((c) => (
                  <tr key={c.name}>
                    <td className="py-2 font-mono text-xs text-navy-900">{c.name}</td>
                    <td className="py-2 font-mono text-xs text-slate-500">{c.dtype}</td>
                    <td className="py-2">
                      <span className={`text-xs ${c.role === 'target' ? 'font-medium text-brand-700' : 'text-slate-500'}`}>{c.role}</span>
                    </td>
                    <td className="tabular py-2 text-right">{c.missing}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </AsyncBoundary>
      </Card>

      <Card title="Summary statistics" subtitle="All records">
        <AsyncBoundary state={stats}>
          {(d) => (
            <div className="overflow-x-auto">
              <table className="tabular w-full min-w-[640px] font-mono text-[13px]">
                <thead className="text-right font-sans text-xs text-slate-500">
                  <tr>
                    <th className="pb-2 text-left font-medium">Column</th>
                    {['Mean', 'Std', 'Min', 'Q1', 'Median', 'Q3', 'Max'].map((h) => <th key={h} className="pb-2 font-medium">{h}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-right">
                  {d.descriptive.map((r) => (
                    <tr key={r.column}>
                      <td className="py-2 text-left font-mono text-xs text-navy-900">{r.column}</td>
                      {[r.mean, r.std, r.min, r.q1, r.median, r.q3, r.max].map((v, i) => <td key={i} className="py-2">{v.toFixed(2)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AsyncBoundary>
      </Card>
    </div>
  )
}

export const DatasetPage = () => {
  const [params, setParams] = useSearchParams()
  const [searchInput, setSearchInput] = useState(params.get('search') ?? '')
  const [query, setQuery] = useState<DatasetQuery>({
    page: 1,
    page_size: 25,
    search: params.get('search') ?? '',
    placement_status: '',
    sort_by: '',
    sort_order: 'asc',
  })
  const debouncedSearch = useDebounced(searchInput, 350)

  // Keep the URL's ?search in sync (e.g. when arriving from the global search).
  useEffect(() => {
    const fromUrl = params.get('search')
    if (fromUrl !== null) setSearchInput(fromUrl)
  }, [params])

  useEffect(() => {
    setQuery((q) => (q.search === debouncedSearch ? q : { ...q, search: debouncedSearch, page: 1 }))
  }, [debouncedSearch])

  const summary = useAsync(() => api.datasetSummary())
  const page = useAsync(() => api.datasetPreview(query), [query])

  const toggleSort = (column: NumericColumn) =>
    setQuery((q) => ({
      ...q,
      page: 1,
      sort_by: column,
      sort_order: q.sort_by === column && q.sort_order === 'asc' ? 'desc' : 'asc',
    }))

  // The backend streams the CSV with a Content-Disposition header, so a plain link download works.
  const download = (filtered: boolean) => {
    const link = document.createElement('a')
    link.href = api.datasetExportUrl(filtered ? query : {})
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  const s = summary.data
  const data = page.data
  const isFiltered = Boolean(query.search || query.placement_status)

  return (
    <>
      <PageHeader
        title="Dataset"
        subtitle={<>Every row of <code>student_performance.csv</code>, as the API serves it</>}
        actions={
          <>
            <button type="button" disabled={!isFiltered} onClick={() => download(true)} title={isFiltered ? undefined : 'Search or filter first'} className="inline-flex h-8 items-center gap-1.5 rounded border border-line bg-white px-3 text-[13px] text-navy-900 hover:bg-surface disabled:opacity-50">
              <Download className="h-3.5 w-3.5" aria-hidden /> Filtered CSV
            </button>
            <button type="button" onClick={() => download(false)} className="inline-flex h-8 items-center gap-1.5 rounded bg-brand-600 px-3 text-[13px] font-medium text-white hover:bg-brand-700">
              <Download className="h-3.5 w-3.5" aria-hidden /> Full CSV
            </button>
          </>
        }
      />

      <StatGroup>
        <Stat label="Rows" loading={summary.loading} value={s ? formatNumber(s.n_records) : '—'} />
        <Stat label="Columns" loading={summary.loading} value={s ? s.n_columns : '—'} detail="6 features, 2 targets" />
        <Stat label="Missing values" loading={summary.loading} value={s ? formatNumber(s.missing_values) : '—'} />
        <Stat label="Duplicate rows" loading={summary.loading} value={s ? formatNumber(s.duplicate_rows) : '—'} detail="Kept if present, never dropped" />
      </StatGroup>

      <Card className="mt-4" title="Records" subtitle="# is the row number in the file. The CSV has no student names or IDs.">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value)
                if (params.get('search')) setParams({}, { replace: true })
              }}
              placeholder="Search any value, e.g. 92.5 or Not Placed"
              aria-label="Search records"
              className="h-8 w-full rounded border border-line pr-3 pl-8 text-[13px] focus:border-brand-400 focus:outline-none"
            />
          </div>
          <select
            value={query.placement_status}
            onChange={(e) => setQuery((q) => ({ ...q, page: 1, placement_status: e.target.value as PlacementStatus | '' }))}
            aria-label="Filter by placement status"
            className="h-8 rounded border border-line bg-white px-2 text-[13px]"
          >
            <option value="">Any placement</option>
            <option value="Placed">Placed</option>
            <option value="Not Placed">Not Placed</option>
          </select>
          <select
            value={query.sort_by ? `${query.sort_by}:${query.sort_order}` : ''}
            onChange={(e) => {
              const [sort_by, sort_order] = e.target.value.split(':') as [NumericColumn | '', SortOrder | undefined]
              setQuery((q) => ({ ...q, page: 1, sort_by, sort_order: sort_order ?? 'asc' }))
            }}
            aria-label="Sort by"
            className="h-8 rounded border border-line bg-white px-2 text-[13px]"
          >
            <option value="">File order</option>
            {NUMERIC_COLUMNS.flatMap((c) => [
              <option key={`${c}:asc`} value={`${c}:asc`}>{columnLabel(c)} ↑</option>,
              <option key={`${c}:desc`} value={`${c}:desc`}>{columnLabel(c)} ↓</option>,
            ])}
          </select>
        </div>

        {page.error ? (
          <ErrorState error={page.error} onRetry={page.reload} />
        ) : !data ? (
          <LoadingState />
        ) : data.rows.length === 0 ? (
          <EmptyState title="No records match these filters" hint="Try a different search term or clear the placement filter." />
        ) : (
          <div className={`overflow-x-auto transition-opacity ${page.loading ? 'opacity-50' : ''}`}>
            <table className="tabular w-full min-w-[900px] font-mono text-[13px]">
              <thead className="border-y border-line bg-surface text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">#</th>
                  {NUMERIC_COLUMNS.map((c) => (
                    <th key={c} className="px-3 py-2 text-right font-medium" aria-sort={query.sort_by === c ? (query.sort_order === 'asc' ? 'ascending' : 'descending') : 'none'}>
                      <button type="button" onClick={() => toggleSort(c)} className="ml-auto inline-flex items-center gap-1 hover:text-navy-900">
                        {c} <SortIcon active={query.sort_by === c} order={query.sort_order ?? 'asc'} />
                      </button>
                    </th>
                  ))}
                  <th className="px-3 py-2 text-left font-medium">placement_status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.rows.map((row) => (
                  <tr key={row.row_index} className="hover:bg-surface">
                    <td className="px-3 py-1.5 whitespace-nowrap text-slate-400">{row.row_index + 1}</td>
                    {NUMERIC_COLUMNS.map((c) => <td key={c} className="px-3 py-1.5 text-right text-navy-900">{row[c]}</td>)}
                    <td className="px-3 py-1.5 font-sans"><PlacementBadge status={row.placement_status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.total > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-slate-600">
            <p className="tabular">
              {formatNumber((data.page - 1) * data.page_size + 1)}–{formatNumber(Math.min(data.total, data.page * data.page_size))} of {formatNumber(data.total)}
            </p>
            <div className="flex items-center gap-2">
              <select value={query.page_size} onChange={(e) => setQuery((q) => ({ ...q, page: 1, page_size: Number(e.target.value) }))} aria-label="Rows per page" className="h-8 rounded border border-line bg-white px-2 text-[13px]">
                {PAGE_SIZES.map((n) => <option key={n} value={n}>{n} per page</option>)}
              </select>
              <button type="button" disabled={data.page <= 1} onClick={() => setQuery((q) => ({ ...q, page: q.page - 1 }))} className="rounded border border-line p-1.5 hover:bg-surface disabled:opacity-40" aria-label="Previous page">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="tabular px-1 font-mono text-xs">{data.page} / {formatNumber(data.total_pages)}</span>
              <button type="button" disabled={data.page >= data.total_pages} onClick={() => setQuery((q) => ({ ...q, page: q.page + 1 }))} className="rounded border border-line p-1.5 hover:bg-surface disabled:opacity-40" aria-label="Next page">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </Card>

      <ColumnsAndStats />
    </>
  )
}
