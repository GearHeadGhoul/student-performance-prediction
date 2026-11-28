import { Link } from 'react-router-dom'
import { CorrelationHeatmap } from '../charts/CorrelationHeatmap'
import { FeatureImportanceChart } from '../charts/FeatureImportanceChart'
import { HistogramChart } from '../charts/HistogramChart'
import { RiskDonut } from '../charts/RiskDonut'
import { AsyncBoundary } from '../components/ui/AsyncBoundary'
import { Card, ChartNote } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { Stat, StatGroup } from '../components/ui/Stat'
import { EmptyState } from '../components/ui/StateViews'
import { useAsync } from '../hooks/useAsync'
import { api } from '../services/api'
import type { Insight, ModelMetrics } from '../types'
import { formatNumber, formatPercent } from '../utils/format'

const InsightList = ({ insights }: { insights: Insight[] }) =>
  insights.length === 0 ? (
    <EmptyState title="Nothing to report" />
  ) : (
    <ul className="divide-y divide-line text-[13px] leading-snug text-slate-700">
      {insights.slice(0, 6).map((insight) => (
        <li key={insight.id} className="py-2.5 first:pt-0 last:pb-0">
          {insight.text}
        </li>
      ))}
    </ul>
  )

const ModelSummary = ({ m }: { m: ModelMetrics }) => {
  const r = m.regression
  const c = m.classification
  const rows = [
    {
      task: 'Exam score',
      model: r.selected_model,
      metrics: [
        ['MAE', r.test_metrics.mae.toFixed(2)],
        ['R²', r.test_metrics.r2.toFixed(3)],
      ],
    },
    {
      task: 'Placement',
      model: c.selected_model,
      metrics: [
        ['Bal. acc.', c.test_metrics.balanced_accuracy.toFixed(3)],
        ['Recall (Not Placed)', c.test_metrics.recall_not_placed.toFixed(3)],
      ],
    },
  ]
  return (
    <>
      <div className="divide-y divide-line">
        {rows.map((row) => (
          <div key={row.task} className="py-3 first:pt-0">
            <p className="text-xs text-slate-500">{row.task}</p>
            <p className="text-sm font-medium text-navy-900">{row.model}</p>
            <dl className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
              {row.metrics.map(([k, v]) => (
                <div key={k} className="flex items-baseline gap-1.5 text-xs">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="tabular font-mono text-navy-900">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
      <p className="mt-3 border-t border-line pt-3 text-xs text-slate-500">
        Held-out test set, {formatNumber(m.test_size)} students.{' '}
        <Link to="/models" className="text-brand-600 hover:underline">Full evaluation</Link>
        {' · '}
        <Link to="/predict" className="text-brand-600 hover:underline">Try a prediction</Link>
      </p>
    </>
  )
}

export const OverviewPage = () => {
  const summary = useAsync(() => api.datasetSummary())
  const stats = useAsync(() => api.statistics())
  const metrics = useAsync(() => api.modelMetrics())
  const importance = useAsync(() => api.featureImportance())
  const risk = useAsync(() => api.riskOverview())

  const s = summary.data
  const clf = metrics.data?.classification.test_metrics

  return (
    <>
      <PageHeader
        title="Student performance dashboard"
        subtitle={<>Statistical machine learning on <code>student_performance.csv</code></>}
      />

      <StatGroup>
        <Stat
          label="Students"
          loading={summary.loading}
          value={s ? formatNumber(s.n_records) : '—'}
          detail={s ? `${s.n_columns} columns, ${s.missing_values} missing` : summary.error?.message}
        />
        <Stat
          label="Mean exam score"
          loading={summary.loading}
          value={s ? s.avg_exam_score.toFixed(2) : '—'}
          detail={s ? `Mean attendance ${s.avg_attendance.toFixed(1)}%` : undefined}
        />
        <Stat
          label="Placement rate"
          loading={summary.loading}
          value={s ? formatPercent(s.placement_rate) : '—'}
          detail={s ? `${formatNumber(s.placement_counts['Not Placed'])} not placed` : undefined}
        />
        <Stat
          label="Placement accuracy"
          loading={metrics.loading}
          value={clf ? formatPercent(clf.accuracy, 1) : 'not trained'}
          detail={clf ? `Balanced ${formatPercent(clf.balanced_accuracy, 1)}, test set` : 'Run scripts/train_models.py'}
        />
      </StatGroup>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        <Card title="Exam score distribution" subtitle="All records, 10-point bins">
          <AsyncBoundary state={stats}>
            {(d) => <HistogramChart bins={d.exam_score_distribution} xLabel="Exam score" />}
          </AsyncBoundary>
        </Card>

        <Card
          title="Feature importance"
          subtitle={importance.data ? `Permutation, ${importance.data.regression.model}` : 'Exam score model'}
        >
          <AsyncBoundary state={importance}>
            {(d) => (
              <>
                <FeatureImportanceChart set={d.regression} />
                <ChartNote>Drop in test R² when the feature is shuffled.</ChartNote>
              </>
            )}
          </AsyncBoundary>
        </Card>

        <Card title="From the data" subtitle="Recomputed from the CSV on each start" className="lg:col-span-2 2xl:col-span-1">
          <AsyncBoundary state={stats}>{(d) => <InsightList insights={d.insights} />}</AsyncBoundary>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-[1.45fr_1fr_0.95fr]">
        <Card title="Correlation" subtitle="Pearson r">
          <AsyncBoundary state={stats}>{(d) => <CorrelationHeatmap data={d.correlation} />}</AsyncBoundary>
        </Card>

        <Card title="Academic risk" subtitle="Out-of-fold predicted exam score">
          <AsyncBoundary state={risk}>
            {(d) => (
              <>
                <RiskDonut overview={d} />
                <ChartNote>The cut-offs are our own starting point, not an institutional standard.</ChartNote>
              </>
            )}
          </AsyncBoundary>
        </Card>

        <Card title="Selected models" className="lg:col-span-2 2xl:col-span-1">
          <AsyncBoundary state={metrics}>{(m) => <ModelSummary m={m} />}</AsyncBoundary>
        </Card>
      </div>
    </>
  )
}
