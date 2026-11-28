import { useState } from 'react'
import { BinnedMeansChart } from '../charts/BinnedMeansChart'
import { BoxPlotChart } from '../charts/BoxPlotChart'
import { CorrelationHeatmap } from '../charts/CorrelationHeatmap'
import { HistogramChart } from '../charts/HistogramChart'
import { ScatterPlot } from '../charts/ScatterPlot'
import { FigureGallery } from '../components/FigureGallery'
import { AsyncBoundary } from '../components/ui/AsyncBoundary'
import { Card, ChartNote } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { Section } from '../components/ui/Section'
import { columnLabel, NUMERIC_COLUMNS } from '../config/features'
import { useAsync } from '../hooks/useAsync'
import { api } from '../services/api'
import type { NumericColumn, RelationshipData, Statistics } from '../types'
import { correlationStrength, formatNumber } from '../utils/format'

const describeRelationship = (rel: RelationshipData) => {
  const dir = rel.pearson >= 0 ? 'positive' : 'negative'
  const r2 = rel.pearson ** 2
  return `${correlationStrength(rel.pearson)} ${dir} association. On its own it explains ${(r2 * 100).toFixed(1)}% of the variance in exam score.`
}

const RelationshipCard = ({ rel }: { rel: RelationshipData }) => (
  <Card title={`${columnLabel(rel.feature)} vs exam score`} subtitle={`r = ${rel.pearson.toFixed(3)}, ${rel.sample.length}-row random sample`}>
    <ScatterPlot points={rel.sample} xLabel={columnLabel(rel.feature)} yLabel="Exam score" height={230} />
    <p className="mt-3 mb-1 text-xs text-slate-500">Mean exam score per bin, all records</p>
    <BinnedMeansChart bins={rel.binned_means} xLabel={columnLabel(rel.feature)} height={170} />
    <ChartNote>{describeRelationship(rel)}</ChartNote>
  </Card>
)

const DistributionExplorer = ({ stats }: { stats: Statistics }) => {
  const [column, setColumn] = useState<NumericColumn>('exam_score')
  const d = stats.descriptive.find((x) => x.column === column)!
  const outliers = stats.outliers.find((o) => o.column === column)
  return (
    <Card
      title="Distribution"
      action={
        <select value={column} onChange={(e) => setColumn(e.target.value as NumericColumn)} aria-label="Column" className="h-7 rounded border border-line bg-white px-1.5 text-xs">
          {NUMERIC_COLUMNS.map((c) => <option key={c} value={c}>{columnLabel(c)}</option>)}
        </select>
      }
    >
      <HistogramChart bins={stats.histograms[column]} xLabel={columnLabel(column)} height={260} />
      <ChartNote>
        <span className="font-mono">mean {d.mean.toFixed(2)} · median {d.median.toFixed(2)} · sd {d.std.toFixed(2)}</span>
        {outliers && outliers.n_outliers > 0 && `. ${formatNumber(outliers.n_outliers)} values fall outside the 1.5×IQR fences (${outliers.lower_fence.toFixed(1)}, ${outliers.upper_fence.toFixed(1)}). We keep them; they're plausible scores.`}
        {column === 'exam_score' && ` ${formatNumber(stats.exam_score_at_100)} rows are exactly 100, so the top of the scale is cut off.`}
      </ChartNote>
    </Card>
  )
}

const Content = ({ stats }: { stats: Statistics }) => {
  const groups = stats.exam_score_by_placement
  const placed = groups.find((g) => g.group === 'Placed')
  const notPlaced = groups.find((g) => g.group === 'Not Placed')
  return (
    <>
      <Card title="Descriptive statistics" subtitle={`n = ${formatNumber(stats.descriptive[0]?.count ?? 0)}`}>
        <div className="overflow-x-auto">
          <table className="tabular w-full min-w-[720px] font-mono text-[13px]">
            <thead className="text-right font-sans text-xs text-slate-500">
              <tr>
                <th className="pb-2 text-left font-medium">Column</th>
                {['Count', 'Mean', 'Median', 'Std', 'Min', 'Max'].map((h) => <th key={h} className="pb-2 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-right">
              {stats.descriptive.map((r) => (
                <tr key={r.column}>
                  <td className="py-2 text-left text-navy-900">{r.column}</td>
                  <td>{formatNumber(r.count)}</td><td>{r.mean.toFixed(2)}</td><td>{r.median.toFixed(2)}</td><td>{r.std.toFixed(2)}</td><td>{r.min.toFixed(2)}</td><td>{r.max.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <DistributionExplorer stats={stats} />
        <Card title="Correlation with exam score" subtitle="Pearson and Spearman">
          <table className="tabular w-full font-mono text-[13px]">
            <thead className="text-right font-sans text-xs text-slate-500">
              <tr><th className="pb-2 text-left font-medium">Feature</th><th className="pb-2 font-medium">Pearson r</th><th className="pb-2 font-medium">Spearman ρ</th><th className="pb-2 font-medium">Strength</th></tr>
            </thead>
            <tbody className="divide-y divide-line text-right">
              {[...stats.target_correlations].sort((a, b) => Math.abs(b.pearson) - Math.abs(a.pearson)).map((t) => (
                <tr key={t.feature}>
                  <td className="py-2 text-left font-sans text-navy-900">{columnLabel(t.feature)}</td>
                  <td className={t.pearson >= 0 ? 'text-brand-700' : 'text-risk'}>{t.pearson.toFixed(3)}</td>
                  <td>{t.spearman.toFixed(3)}</td>
                  <td className="font-sans text-slate-500">{correlationStrength(t.pearson)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ChartNote>
            These are correlations. Something the data doesn't record, like motivation, could be driving both a habit and the score.
          </ChartNote>
        </Card>
      </div>

      <Card className="mt-4" title="Correlation matrix" subtitle="Pearson r. Features are close to independent of each other.">
        <CorrelationHeatmap data={stats.correlation} rawNames />
      </Card>

      <Section title="Relationships with exam score" />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {stats.relationships.map((rel) => <RelationshipCard key={rel.feature} rel={rel} />)}
      </div>

      <Card className="mt-4" title="Exam score by placement" subtitle="Box is the IQR, line the median, dot the mean, whiskers 1.5×IQR">
        <BoxPlotChart groups={groups} valueLabel="Exam score" />
        {placed && notPlaced && (
          <ChartNote>
            {notPlaced.max < placed.min
              ? `No overlap. The highest Not Placed score is ${notPlaced.max.toFixed(2)} and the lowest Placed score is ${placed.min.toFixed(2)}, so placement is effectively a cut-off on exam score.`
              : `The groups overlap between ${placed.min.toFixed(1)} and ${notPlaced.max.toFixed(1)}.`}{' '}
            That's why the placement model never sees exam_score. With it, the model would be predicting the answer from the answer.
          </ChartNote>
        )}
      </Card>
    </>
  )
}

export const StatisticsPage = () => {
  const stats = useAsync(() => api.statistics())
  return (
    <>
      <PageHeader title="Statistics" subtitle="Computed from the CSV when the API starts" />
      <AsyncBoundary state={stats} loadingClassName="h-96">{(d) => <Content stats={d} />}</AsyncBoundary>
      <Section title="Saved figures">Written by scripts/run_eda.py</Section>
      <FigureGallery group="eda" emptyHint="Run python scripts/run_eda.py to generate them." />
    </>
  )
}
