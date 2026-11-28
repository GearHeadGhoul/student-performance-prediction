import { Bar, BarChart, CartesianGrid, ErrorBar, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { columnLabel } from '../config/features'
import type { ImportanceSet } from '../types'
import { ANIMATE, AXIS_PROPS, CHART_COLORS, TOOLTIP_PROPS } from './theme'

interface FeatureImportanceChartProps {
  set: ImportanceSet
  height?: number
  showErrorBars?: boolean
}

export const FeatureImportanceChart = ({ set, height = 260, showErrorBars = false }: FeatureImportanceChartProps) => {
  const data = [...set.items]
    .sort((a, b) => b.importance_mean - a.importance_mean)
    .map((item) => ({ ...item, label: columnLabel(item.feature), error: item.importance_std }))

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 48, bottom: 4, left: 4 }} barCategoryGap="22%">
        <CartesianGrid horizontal={false} stroke={CHART_COLORS.grid} />
        <XAxis type="number" {...AXIS_PROPS} domain={[(min: number) => (min < -0.005 ? min : 0), 'auto']} tickFormatter={(v: number) => v.toFixed(2)} />
        <YAxis type="category" dataKey="label" {...AXIS_PROPS} axisLine={false} width={118} tick={{ fontSize: 13, fill: CHART_COLORS.navy }} />
        <Tooltip
          {...TOOLTIP_PROPS}
          formatter={(value, _name, item) => [`${Number(value).toFixed(4)} ± ${(item.payload as { error: number }).error.toFixed(4)}`, set.metric]}
        />
        <Bar isAnimationActive={ANIMATE} dataKey="importance_mean" fill={CHART_COLORS.primaryDark} radius={[0, 1, 1, 0]}>
          {showErrorBars && <ErrorBar dataKey="error" width={4} stroke={CHART_COLORS.navy} direction="x" />}
          <LabelList dataKey="importance_mean" position="right" formatter={(v) => Number(v).toFixed(3)} style={{ fontSize: 12, fill: CHART_COLORS.navy }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
