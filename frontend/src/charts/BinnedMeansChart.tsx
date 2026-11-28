import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { BinnedMean } from '../types'
import { ANIMATE, AXIS_PROPS, CHART_COLORS, TOOLTIP_PROPS } from './theme'

interface BinnedMeansChartProps {
  bins: BinnedMean[]
  xLabel: string
  height?: number
}

/** Mean exam score within equal-width bins of a feature. */
export const BinnedMeansChart = ({ bins, xLabel, height = 220 }: BinnedMeansChartProps) => (
  <ResponsiveContainer width="100%" height={height}>
    <BarChart data={bins.filter((b) => b.count > 0)} margin={{ top: 8, right: 8, bottom: 22, left: 4 }}>
      <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} />
      <XAxis dataKey="label" {...AXIS_PROPS} label={{ value: xLabel, position: 'insideBottom', offset: -14, fontSize: 12, fill: CHART_COLORS.navy }} />
      <YAxis {...AXIS_PROPS} axisLine={false} width={40} domain={['dataMin - 5', 100]} tickFormatter={(v: number) => v.toFixed(0)} />
      <Tooltip
        {...TOOLTIP_PROPS}
        formatter={(v, _n, item) => [`${Number(v).toFixed(2)} (n = ${(item.payload as BinnedMean).count})`, 'Mean exam score']}
      />
      <Bar isAnimationActive={ANIMATE} dataKey="mean_exam_score" fill={CHART_COLORS.primaryLight} radius={[1, 1, 0, 0]} />
    </BarChart>
  </ResponsiveContainer>
)
