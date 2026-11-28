import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAsync } from '../hooks/useAsync'
import { api } from '../services/api'
import type { SavedFigure } from '../types'
import { AsyncBoundary } from './ui/AsyncBoundary'
import { EmptyState } from './ui/StateViews'

interface FigureGalleryProps {
  group: SavedFigure['group']
  emptyHint: string
}

/** The Matplotlib/Seaborn PNGs the backend scripts save. Click one to see it full size. */
export const FigureGallery = ({ group, emptyHint }: FigureGalleryProps) => {
  const figures = useAsync(() => api.figures())
  const [open, setOpen] = useState<SavedFigure | null>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <AsyncBoundary state={figures} loadingClassName="h-40">
        {(all) => {
          const items = all.filter((f) => f.group === group)
          if (!items.length) return <EmptyState title="No saved figures yet" hint={emptyHint} />
          return (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((f) => (
                <li key={f.file}>
                  <button type="button" onClick={() => setOpen(f)} className="group block w-full overflow-hidden rounded-md border border-line bg-white text-left hover:border-brand-300">
                    <div className="flex aspect-[4/3] items-center justify-center p-2">
                      <img src={f.url} alt={f.title} loading="lazy" className="max-h-full max-w-full object-contain" />
                    </div>
                    <div className="border-t border-line px-3 py-2">
                      <p className="text-[13px] font-medium text-navy-900 group-hover:text-brand-700">{f.title}</p>
                      <p className="font-mono text-[11px] text-slate-400">{f.file}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )
        }}
      </AsyncBoundary>
      {open && (
        <div role="dialog" aria-modal="true" aria-label={open.title} className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4" onClick={() => setOpen(null)}>
          <div className="relative max-h-full max-w-5xl overflow-auto rounded-md bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setOpen(null)} className="absolute top-3 right-3 rounded p-1 text-slate-500 hover:bg-surface" aria-label="Close">
              <X className="h-4 w-4" />
            </button>
            <p className="mb-1 pr-10 text-sm font-semibold text-navy-900">{open.title}</p>
            <p className="mb-3 text-xs text-slate-500">{open.caption}</p>
            <img src={open.url} alt={open.title} className="max-h-[78vh] w-auto" />
          </div>
        </div>
      )}
    </>
  )
}
