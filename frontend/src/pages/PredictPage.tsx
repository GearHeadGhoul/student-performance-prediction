import { Loader2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ANIMATE, AXIS_PROPS, CHART_COLORS, TOOLTIP_PROPS } from '../charts/theme'
import { Card, ChartNote } from '../components/ui/Card'
import { Stat, StatGroup } from '../components/ui/Stat'
import { PageHeader } from '../components/ui/PageHeader'
import { RiskBadge } from '../components/ui/RiskBadge'
import { EmptyState } from '../components/ui/StateViews'
import { columnLabel, FEATURES, type FeatureMeta } from '../config/features'
import { ApiError, api } from '../services/api'
import type { ExamScorePrediction, FeatureContribution, FeatureName, PlacementPrediction, StudentFeatures } from '../types'
import { formatPercent, formatSigned } from '../utils/format'

type FormValues = Record<FeatureName, string>
type FormErrors = Partial<Record<FeatureName, string>>

const DEFAULT_VALUES: FormValues = {
  study_hours: '6',
  attendance: '70',
  sleep_hours: '7',
  internet_usage: '6',
  assignments_completed: '10',
  previous_score: '65',
}

const validateField = (meta: FeatureMeta, raw: string): string | undefined => {
  if (raw.trim() === '') return `${meta.label} is required.`
  const value = Number(raw)
  if (!Number.isFinite(value)) return `${meta.label} must be a number.`
  if (value < meta.min || value > meta.max) return `${meta.label} must be between ${meta.min} and ${meta.max}.`
  if (meta.step === 1 && !Number.isInteger(value)) return `${meta.label} must be a whole number.`
  return undefined
}

const validate = (values: FormValues): FormErrors =>
  Object.fromEntries(
    FEATURES.map((meta) => [meta.name, validateField(meta, values[meta.name])]).filter(([, e]) => e),
  ) as FormErrors

const FeatureInput = ({ meta, value, error, onChange }: { meta: FeatureMeta; value: string; error?: string; onChange: (v: string) => void }) => {
  const id = `field-${meta.name}`
  const numeric = Number(value)
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-[13px] font-medium text-navy-900">{meta.label}</label>
        <code className="text-[11px] text-slate-400">{meta.name}</code>
      </div>
      <div className="mt-1.5 flex items-center gap-3">
        <input
          type="range"
          min={meta.min}
          max={meta.max}
          step={meta.step}
          value={Number.isFinite(numeric) ? Math.min(meta.max, Math.max(meta.min, numeric)) : meta.min}
          onChange={(e) => onChange(e.target.value)}
          className="h-1.5 flex-1 cursor-pointer accent-brand-600"
          aria-label={`${meta.label} slider`}
          tabIndex={-1}
        />
        <div className="relative w-20">
          <input
            id={id}
            type="number"
            inputMode="decimal"
            min={meta.min}
            max={meta.max}
            step={meta.step}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={`${id}-hint`}
            className={`tabular h-8 w-full rounded border bg-white pr-1 pl-2 font-mono text-[13px] text-navy-900 focus:outline-none ${
              error ? 'border-risk' : 'border-line focus:border-brand-400'
            }`}
          />
        </div>
      </div>
      <p id={`${id}-hint`} className={`mt-1 text-xs ${error ? 'text-risk' : 'text-slate-500'}`}>
        {error ?? `${meta.help} ${meta.min} to ${meta.max} ${meta.unit}`}
      </p>
    </div>
  )
}

const ContributionChart = ({ items }: { items: FeatureContribution[] }) => {
  const data = [...items]
    .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))
    .map((c) => ({ ...c, label: columnLabel(c.feature) }))
  return (
    <ResponsiveContainer width="100%" height={210}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 4 }}>
        <CartesianGrid horizontal={false} stroke={CHART_COLORS.grid} />
        <XAxis type="number" {...AXIS_PROPS} tickFormatter={(v: number) => (Math.abs(v) < 1 ? v.toFixed(2) : v.toFixed(1))} />
        <YAxis type="category" dataKey="label" {...AXIS_PROPS} axisLine={false} width={110} tick={{ fontSize: 12, fill: CHART_COLORS.navy }} />
        <ReferenceLine x={0} stroke="#94a3b8" />
        <Tooltip
          {...TOOLTIP_PROPS}
          formatter={(v, _n, item) => {
            const p = item.payload as FeatureContribution
            return [`${formatSigned(Number(v))} pts (input ${p.value} vs typical ${p.reference_value.toFixed(1)})`, 'Effect on prediction']
          }}
        />
        <Bar isAnimationActive={ANIMATE} dataKey="contribution" radius={1}>
          {data.map((d) => <Cell key={d.feature} fill={d.contribution >= 0 ? CHART_COLORS.ok : CHART_COLORS.risk} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

interface Results {
  exam: ExamScorePrediction
  placement: PlacementPrediction
}

const ResultPanel = ({ results }: { results: Results }) => {
  const { exam, placement } = results
  const t = exam.risk_thresholds
  return (
    <div className="space-y-4">
      <StatGroup cols={3}>
        <Stat
          label="Predicted exam score"
          value={<>{exam.predicted_exam_score.toFixed(1)}<span className="text-sm text-slate-400"> / 100</span></>}
          detail={`±${exam.model_test_mae.toFixed(1)} typical error (test MAE)`}
        />
        <div className="min-w-0 bg-white px-4 py-3.5">
          <p className="text-xs text-slate-500">Academic risk</p>
          <div className="mt-1.5"><RiskBadge risk={exam.risk_category} /></div>
          <p className="tabular mt-1.5 font-mono text-[11px] text-slate-500">high &lt; {t.high_risk_below} ≤ medium &lt; {t.medium_risk_below} ≤ low</p>
        </div>
        <Stat
          label="P(placed)"
          value={formatPercent(placement.probability_placed, 1)}
          detail={<>Predicted <span className="font-medium text-navy-900">{placement.predicted_status}</span> at threshold {placement.decision_threshold.toFixed(2)}</>}
        />
      </StatGroup>

      <Card title="Why this prediction" subtitle="Change in predicted score when each input is set to the training median">
        <ContributionChart items={exam.contributions} />
        <p className="mt-3 text-[13px] leading-relaxed text-slate-700">{exam.explanation}</p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-700">{placement.explanation}</p>
        <ChartNote>The model learned these from correlations. Changing one habit won't move a real score by the same amount.</ChartNote>
      </Card>

      <Card title="Models used">
        <dl className="grid grid-cols-1 gap-4 text-[13px] sm:grid-cols-2">
          <div>
            <dt className="text-xs text-slate-500">Exam score</dt>
            <dd className="font-medium text-navy-900">{exam.model_name}</dd>
            <dd className="tabular font-mono text-xs text-slate-500">R² {exam.model_test_r2.toFixed(3)}, MAE {exam.model_test_mae.toFixed(2)}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Placement</dt>
            <dd className="font-medium text-navy-900">{placement.model_name}</dd>
            <dd className="tabular font-mono text-xs text-slate-500">Not Placed recall {placement.model_test_recall_not_placed.toFixed(3)}</dd>
          </div>
        </dl>
      </Card>
    </div>
  )
}

export const PredictPage = () => {
  const [values, setValues] = useState<FormValues>(DEFAULT_VALUES)
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [requestError, setRequestError] = useState<string | null>(null)
  const [results, setResults] = useState<Results | null>(null)

  const update = (name: FeatureName, raw: string) => {
    setValues((prev) => ({ ...prev, [name]: raw }))
    if (errors[name]) {
      const meta = FEATURES.find((f) => f.name === name)!
      setErrors((prev) => ({ ...prev, [name]: validateField(meta, raw) }))
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const found = validate(values)
    setErrors(found)
    if (Object.keys(found).length) return

    const features = Object.fromEntries(FEATURES.map((f) => [f.name, Number(values[f.name])])) as StudentFeatures
    setSubmitting(true)
    setRequestError(null)
    try {
      const [exam, placement] = await Promise.all([api.predictExamScore(features), api.predictPlacement(features)])
      setResults({ exam, placement })
    } catch (err) {
      setResults(null)
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors as FormErrors)
      setRequestError(err instanceof Error ? err.message : 'Prediction failed.')
    } finally {
      setSubmitting(false)
    }
  }

  const reset = () => {
    setValues(DEFAULT_VALUES)
    setErrors({})
    setResults(null)
    setRequestError(null)
  }

  return (
    <>
      <PageHeader title="Predict" subtitle="Score one student with both models. Inputs are limited to the ranges seen in training." />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Card title="Inputs">
          <form onSubmit={submit} noValidate className="space-y-4">
            {FEATURES.map((meta) => (
              <FeatureInput key={meta.name} meta={meta} value={values[meta.name]} error={errors[meta.name]} onChange={(v) => update(meta.name, v)} />
            ))}
            <div className="flex flex-wrap gap-2 border-t border-line pt-4">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-8 items-center gap-2 rounded bg-brand-600 px-3.5 text-[13px] font-medium text-white hover:bg-brand-700 disabled:cursor-wait disabled:opacity-70"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                Predict
              </button>
              <button type="button" onClick={reset} className="inline-flex h-8 items-center rounded border border-line px-3 text-[13px] text-slate-700 hover:bg-surface">
                Reset to medians
              </button>
            </div>
          </form>
        </Card>

        <div aria-live="polite">
          {requestError ? (
            <Card>
              <div role="alert">
                <p className="text-sm font-medium text-risk">Prediction failed</p>
                <p className="mt-1 text-[13px] text-slate-600">{requestError}</p>
              </div>
            </Card>
          ) : results ? (
            <ResultPanel results={results} />
          ) : (
            <Card className="h-full">
              <EmptyState
                className="h-full min-h-72"
                title={submitting ? 'Running both models' : 'No prediction yet'}
                hint="Defaults are the training medians. Change any input and press Predict."
              />
            </Card>
          )}
        </div>
      </div>
    </>
  )
}
