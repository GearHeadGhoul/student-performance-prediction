import { Loader2, RotateCw } from 'lucide-react'

export const LoadingState = ({ label = 'Loading', className = 'h-56' }: { label?: string; className?: string }) => (
  <div role="status" className={`flex items-center justify-center gap-2 text-xs text-slate-500 ${className}`}>
    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
    {label}
  </div>
)

export const Skeleton = ({ className = '' }: { className?: string }) => (
  <div className={`animate-pulse rounded bg-slate-200/70 ${className}`} />
)

interface ErrorStateProps {
  error: Error
  onRetry?: () => void
  className?: string
}

export const ErrorState = ({ error, onRetry, className = 'h-56' }: ErrorStateProps) => (
  <div role="alert" className={`flex flex-col items-center justify-center gap-1.5 px-4 text-center ${className}`}>
    <p className="text-sm font-medium text-navy-900">Couldn't load this</p>
    <p className="max-w-sm text-xs text-slate-500">{error.message}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-1.5 inline-flex h-7 items-center gap-1.5 rounded border border-line px-2.5 text-xs text-navy-900 hover:bg-surface"
      >
        <RotateCw className="h-3 w-3" aria-hidden /> Retry
      </button>
    )}
  </div>
)

export const EmptyState = ({ title, hint, className = 'h-48' }: { title: string; hint?: string; className?: string }) => (
  <div className={`flex flex-col items-center justify-center gap-1 text-center ${className}`}>
    <p className="text-sm font-medium text-navy-900">{title}</p>
    {hint && <p className="text-xs text-slate-500">{hint}</p>}
  </div>
)
