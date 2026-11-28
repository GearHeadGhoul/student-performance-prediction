import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { HistogramBin } from '../types'
import { formatNumber } from '../utils/format'
import { ANIMATE, AXIS_PROPS, CHART_COLORS, TOOLTIP_PROPS } from './theme'

interface HistogramChartProps {
  bins: HistogramBin[]
  xLabel: string
  yLabel?: string
  height?: number
  color?: string
  /** Bars get a light-to-dark ramp, like the reference design. */
  ramp?: boolean
}

const RAMP = ['#b7c8ee', '#8ba6e0', '#5d82d0', '#3c66c4', '#2c53b0', '#234392']

export const HistogramChart = ({ bins, xLabel, yLabel = 'Students', height = 260, color = CHART_COLORS.primary, ramp = false }: HistogramChartProps) => (
  <ResponsiveContainer width="100%" height={height}>
    <BarChart data={bins} margin={{ top: 8, right: 8, bottom: 22, left: 8 }} barCategoryGap="12%">
      <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} />
      <XAxis dataKey="label" {...AXIS_PROPS} interval="preserveStartEnd" label={{ value: xLabel, position: 'insideBottom', offset: -14, fontSize: 12, fill: CHART_COLORS.navy }} />
      <YAxis {...AXIS_PROPS} axisLine={false} width={48} tickFormatter={(v: number) => formatNumber(v)} label={{ value: yLabel, angle: -90, position: 'insideLeft', offset: 2, fontSize: 12, fill: CHART_COLORS.navy, style: { textAnchor: 'middle' } }} />
      <Tooltip {...TOOLTIP_PROPS} formatter={(value) => [`${formatNumber(Number(value))} students`, 'Count']} labelFormatter={(label) => `${xLabel}: ${label}`} />
      <Bar isAnimationActive={ANIMATE} dataKey="count" radius={[1, 1, 0, 0]} fill={color}>
        {ramp && bins.map((bin, i) => <Cell key={bin.label} fill={RAMP[Math.min(RAMP.length - 1, Math.round((i / Math.max(1, bins.length - 1)) * (RAMP.length - 1)))]} />)}
      </Bar>
    </BarChart>
  </ResponsiveContainer>
)
