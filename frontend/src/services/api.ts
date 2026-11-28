import type {
  DatasetPage,
  DatasetQuery,
  DatasetSummary,
  ExamScorePrediction,
  FeatureImportance,
  HealthStatus,
  ModelMetrics,
  PlacementPrediction,
  RiskOverview,
  SavedFigure,
  Statistics,
  StudentFeatures,
} from '../types'

/**
 * All data comes from the FastAPI backend. There is deliberately no fallback to
 * placeholder data: if a request fails, the UI shows the error instead.
 */
const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''

export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: Record<string, string>

  constructor(message: string, status: number, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

interface ValidationIssue {
  loc?: (string | number)[]
  msg?: string
}

const parseError = async (response: Response): Promise<ApiError> => {
  let message = `Request failed (${response.status})`
  const fieldErrors: Record<string, string> = {}
  try {
    const body = (await response.json()) as { detail?: string | ValidationIssue[] }
    if (typeof body.detail === 'string') {
      message = body.detail
    } else if (Array.isArray(body.detail)) {
      message = 'Some inputs are invalid.'
      for (const issue of body.detail) {
        const field = issue.loc?.[issue.loc.length - 1]
        if (typeof field === 'string' && issue.msg) fieldErrors[field] = issue.msg
      }
    }
  } catch {
    // Non-JSON error body: keep the generic message.
  }
  return new ApiError(message, response.status, fieldErrors)
}

const OFFLINE_MESSAGE = 'Cannot reach the prediction backend. Make sure the FastAPI server is running on port 8000.'

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    })
  } catch {
    throw new ApiError(OFFLINE_MESSAGE, 0)
  }
  // The Vite dev proxy answers 502/504 itself when the backend is not running.
  if (response.status === 502 || response.status === 504) throw new ApiError(OFFLINE_MESSAGE, 0)
  if (!response.ok) throw await parseError(response)
  return (await response.json()) as T
}

// GET responses for static resources are cached for the session; failed
// requests are evicted so a retry hits the network again.
const cache = new Map<string, Promise<unknown>>()

const cachedGet = <T>(path: string, loader: () => Promise<T>): Promise<T> => {
  const hit = cache.get(path)
  if (hit) return hit as Promise<T>
  const pending = loader().catch((error: unknown) => {
    cache.delete(path)
    throw error
  })
  cache.set(path, pending)
  return pending
}

const toQueryString = (query: Partial<DatasetQuery>): string => {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '' && value !== null) params.set(key, String(value))
  }
  return params.toString()
}

export const api = {
  health: (): Promise<HealthStatus> => request('/api/health'),

  datasetSummary: (): Promise<DatasetSummary> => cachedGet('summary', () => request('/api/dataset/summary')),

  datasetPreview: (query: DatasetQuery): Promise<DatasetPage> => request(`/api/dataset/preview?${toQueryString(query)}`),

  /** URL of the CSV export endpoint for the given filters (no filters = full dataset). */
  datasetExportUrl: (query: Partial<DatasetQuery>): string => {
    const { search, placement_status, sort_by, sort_order } = query
    const qs = toQueryString({ search, placement_status, sort_by, sort_order })
    return `${API_BASE}/api/dataset/export${qs ? `?${qs}` : ''}`
  },

  statistics: (): Promise<Statistics> => cachedGet('statistics', () => request('/api/statistics')),

  modelMetrics: (): Promise<ModelMetrics> => cachedGet('metrics', () => request('/api/model/metrics')),

  featureImportance: (): Promise<FeatureImportance> => cachedGet('importance', () => request('/api/model/feature-importance')),

  riskOverview: (): Promise<RiskOverview> => cachedGet('risk', () => request('/api/risk/overview')),

  figures: (): Promise<SavedFigure[]> => cachedGet('figures', () => request('/api/eda/figures')),

  predictExamScore: (features: StudentFeatures): Promise<ExamScorePrediction> =>
    request('/api/predict/exam-score', { method: 'POST', body: JSON.stringify(features) }),

  predictPlacement: (features: StudentFeatures): Promise<PlacementPrediction> =>
    request('/api/predict/placement', { method: 'POST', body: JSON.stringify(features) }),
}
