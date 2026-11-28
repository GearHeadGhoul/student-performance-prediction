import type { ReactNode } from 'react'
import { ConfusionMatrix } from '../charts/ConfusionMatrix'
import { FeatureImportanceChart } from '../charts/FeatureImportanceChart'
import { HistogramChart } from '../charts/HistogramChart'
import { RocCurveChart } from '../charts/RocCurveChart'
import { ScatterPlot } from '../charts/ScatterPlot'
import { FigureGallery } from '../components/FigureGallery'
import { AsyncBoundary } from '../components/ui/AsyncBoundary'
import { Card, ChartNote } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { Section } from '../components/ui/Section'
import { Stat, StatGroup } from '../components/ui/Stat'
import { columnLabel } from '../config/features'
import { useAsync } from '../hooks/useAsync'
import { api } from '../services/api'
import type { ModelMetrics } from '../types'
import { formatNumber, formatPercent } from '../utils/format'

const vs = (baseline: string) => `baseline ${baseline}`
const fmt = (v: number, d = 3) => v.toFixed(d)
const pm = (mean: number, std: number, d = 3) => (
  <>
    {mean.toFixed(d)}
    <span className="text-slate-400"> ±{std.toFixed(d)}</span>
  </>
)

const Th = ({ children, left }: { children: ReactNode; left?: boolean }) => (
  <th className={`px-2 pb-2 font-medium ${left ? 'text-left' : 'text-right'}`}>{children}</th>
)

const Selected = () => <span className="ml-2 font-mono text-[10px] text-brand-600">selected</span>

const Regression = ({ m }: { m: ModelMetrics }) => {
  const r = m.regression
  const minScore = Math.min(...r.actual_vs_predicted.map((p) => Math.min(p.actual, p.predicted)))
  return (
    <>
      <Section title={`Exam score regression · ${r.selected_model}`}>Test set, evaluated once after selection</Section>
      <StatGroup cols={3}>
        <Stat label="MAE (points)" value={fmt(r.test_metrics.mae)} detail={vs(fmt(r.baseline_test_metrics.mae))} />
        <Stat label="RMSE (points)" value={fmt(r.test_metrics.rmse)} detail={vs(fmt(r.baseline_test_metrics.rmse))} />
        <Stat label="R²" value={fmt(r.test_metrics.r2)} detail={vs(fmt(r.baseline_test_metrics.r2))} />
      </StatGroup>
      <p className="mt-2 text-xs text-slate-500">{r.selection_rationale}</p>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Actual vs predicted" subtitle={`${r.actual_vs_predicted.length} test students`}>
          <ScatterPlot
            points={r.actual_vs_predicted.map((p) => ({ x: p.actual, y: p.predicted }))}
            xLabel="Actual exam score"
            yLabel="Predicted"
            identityLine
            domain={[Math.floor(minScore / 10) * 10, 100]}
            height={300}
          />
          <ChartNote>The column of points at 100 is the score cap. The model can't tell those students apart.</ChartNote>
        </Card>
        <Card title="Residuals" subtitle="Actual minus predicted, test set">
          <HistogramChart bins={r.residual_histogram} xLabel="Residual (points)" yLabel="Students" height={300} />
        </Card>
      </div>

      <Card className="mt-4" title="Cross-validation" subtitle={`${r.cv_folds}-fold on the training set, mean ± sd`}>
        <div className="overflow-x-auto">
          <table className="tabular w-full min-w-[680px] font-mono text-[13px]">
            <thead className="font-sans text-xs text-slate-500">
              <tr><Th left>Model</Th><Th>MAE</Th><Th>RMSE</Th><Th>R²</Th><Th>Fit (s)</Th></tr>
            </thead>
            <tbody className="divide-y divide-line text-right">
              {r.comparison.map((row) => (
                <tr key={row.model} className={row.model === r.selected_model ? 'bg-brand-50/50' : ''}>
                  <td className="px-2 py-2 text-left font-sans text-navy-900">{row.model}{row.model === r.selected_model && <Selected />}</td>
                  <td className="px-2">{pm(row.cv_mae_mean, row.cv_mae_std)}</td>
                  <td className="px-2">{pm(row.cv_rmse_mean, row.cv_rmse_std)}</td>
                  <td className="px-2">{pm(row.cv_r2_mean, row.cv_r2_std)}</td>
                  <td className="px-2">{row.fit_time_mean.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}

const Classification = ({ m }: { m: ModelMetrics }) => {
  const c = m.classification
  const t = c.test_metrics
  const b = c.baseline_test_metrics
  return (
    <>
      <Section title={`Placement classification · ${c.selected_model}`}>
        Positive class {c.positive_label}. exam_score is not an input.
      </Section>
      <StatGroup cols={6}>
        <Stat label="Accuracy" value={formatPercent(t.accuracy, 1)} detail={vs(formatPercent(b.accuracy, 1))} />
        <Stat label="Balanced acc." value={fmt(t.balanced_accuracy)} detail={vs(fmt(b.balanced_accuracy))} />
        <Stat label="ROC-AUC" value={fmt(t.roc_auc)} detail={vs(fmt(b.roc_auc))} />
        <Stat label="Precision" value={fmt(t.precision)} detail={vs(fmt(b.precision))} />
        <Stat label="Recall" value={fmt(t.recall)} detail={vs(fmt(b.recall))} />
        <Stat label="Recall, Not Placed" value={fmt(t.recall_not_placed)} detail={vs(fmt(b.recall_not_placed))} />
      </StatGroup>
      <p className="mt-2 text-xs text-slate-500">
        {c.selection_rationale} The baseline always predicts Placed. It gets {formatPercent(b.accuracy, 1)} accuracy and finds no one who needs help, which is why accuracy wasn't the selection metric.
      </p>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Confusion matrix" subtitle="Test set">
          <ConfusionMatrix labels={c.confusion_matrix.labels} matrix={c.confusion_matrix.matrix} />
          <table className="tabular mt-5 w-full font-mono text-[13px]">
            <thead className="font-sans text-xs text-slate-500">
              <tr><Th left>Class</Th><Th>Precision</Th><Th>Recall</Th><Th>F1</Th><Th>n</Th></tr>
            </thead>
            <tbody className="divide-y divide-line text-right">
              {c.classification_report.map((row) => (
                <tr key={row.label}>
                  <td className="px-2 py-2 text-left font-sans text-navy-900">{row.label}</td>
                  <td className="px-2">{fmt(row.precision)}</td>
                  <td className="px-2">{fmt(row.recall)}</td>
                  <td className="px-2">{fmt(row.f1)}</td>
                  <td className="px-2">{formatNumber(row.support)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card title="ROC curve" subtitle={`Test set, AUC ${fmt(t.roc_auc)}`}>
          <RocCurveChart points={c.roc_curve} auc={t.roc_auc} height={330} />
        </Card>
      </div>

      <Card className="mt-4" title="Cross-validation" subtitle={`Stratified ${c.cv_folds}-fold on the training set`}>
        <div className="overflow-x-auto">
          <table className="tabular w-full min-w-[820px] font-mono text-[13px]">
            <thead className="font-sans text-xs text-slate-500">
              <tr>
                <Th left>Model</Th><Th>Accuracy</Th><Th>Bal. acc.</Th><Th>Precision</Th><Th>Recall</Th><Th>F1</Th><Th>ROC-AUC</Th><Th>Recall, Not Placed</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-right">
              {c.comparison.map((row) => (
                <tr key={row.model} className={row.model === c.selected_model ? 'bg-brand-50/50' : ''}>
                  <td className="px-2 py-2 text-left font-sans text-navy-900">{row.model}{row.model === c.selected_model && <Selected />}</td>
                  <td className="px-2">{pm(row.cv_accuracy_mean, row.cv_accuracy_std)}</td>
                  <td className="px-2">{fmt(row.cv_balanced_accuracy_mean)}</td>
                  <td className="px-2">{fmt(row.cv_precision_mean)}</td>
                  <td className="px-2">{fmt(row.cv_recall_mean)}</td>
                  <td className="px-2">{fmt(row.cv_f1_mean)}</td>
                  <td className="px-2">{pm(row.cv_roc_auc_mean, row.cv_roc_auc_std)}</td>
                  <td className="px-2">{fmt(row.cv_recall_not_placed_mean)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}

const Importance = () => {
  const importance = useAsync(() => api.featureImportance())
  return (
    <>
      <Section title="Feature importance">Permutation on the test set, 20 repeats. Measures reliance, not cause.</Section>
      <AsyncBoundary state={importance}>
        {(d) => (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {[d.regression, d.classification].map((set, i) => (
              <Card key={set.model + i} title={i === 0 ? 'Exam score model' : 'Placement model'} subtitle={`${set.model}, ${set.metric.toLowerCase()}`}>
                <FeatureImportanceChart set={set} showErrorBars />
                {set.model_based && (
                  <div className="mt-3 border-t border-line pt-3">
                    <p className="mb-2 text-xs text-slate-500">{set.model_based.kind}</p>
                    <ul className="tabular grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-3">
                      {set.model_based.items.map((it) => (
                        <li key={it.feature} className="flex justify-between gap-2">
                          <span className="text-slate-600">{columnLabel(it.feature)}</span>
                          <span className={`font-mono ${it.value < 0 ? 'text-risk' : 'text-navy-900'}`}>{it.value.toFixed(3)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </AsyncBoundary>
    </>
  )
}

export const ModelsPage = () => {
  const metrics = useAsync(() => api.modelMetrics())
  const d = metrics.data
  return (
    <>
      <PageHeader
        title="Models"
        subtitle={
          d ? (
            <span className="font-mono text-xs">
              trained {new Date(d.trained_at).toLocaleString()} · {formatNumber(d.train_size)} train / {formatNumber(d.test_size)} test · random_state={d.random_state}
            </span>
          ) : (
            'Evaluation results from the backend'
          )
        }
      />
      <AsyncBoundary state={metrics} loadingClassName="h-96">
        {(m) => (
          <>
            <Regression m={m} />
            <Classification m={m} />
            <Importance />
            <Section title="Saved figures">Written by scripts/train_models.py</Section>
            <FigureGallery group="model" emptyHint="Run python scripts/train_models.py to generate them." />
          </>
        )}
      </AsyncBoundary>
    </>
  )
}
