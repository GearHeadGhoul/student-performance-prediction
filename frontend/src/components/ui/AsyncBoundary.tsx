import type { ReactNode } from 'react'
import type { AsyncState } from '../../hooks/useAsync'
import { ErrorState, LoadingState } from './StateViews'

interface AsyncBoundaryProps<T> {
  state: AsyncState<T>
  children: (data: T) => ReactNode
  loadingClassName?: string
  loadingLabel?: string
}

/** Renders loading / error states for a useAsync result, then the content. */
export const AsyncBoundary = <T,>({ state, children, loadingClassName, loadingLabel }: AsyncBoundaryProps<T>) => {
  if (state.error) return <ErrorState error={state.error} onRetry={state.reload} className={loadingClassName} />
  if (state.loading || state.data === null) return <LoadingState className={loadingClassName} label={loadingLabel} />
  return <>{children(state.data)}</>
}
