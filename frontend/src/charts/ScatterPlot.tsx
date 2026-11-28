import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts'
import type { ScatterPoint } from '../types'
import { AXIS_PROPS, CHART_COLORS, TOOLTIP_PROPS } from './theme'

interface ScatterPlotProps {
  points: ScatterPoint[]
  xLabel: string
  yLabel: string
  height?: number
  /** Optional y = x reference diagonal (e.g. actual vs predicted). */
  identityLine?: boolean
  domain?: [number, number]
}

export const ScatterPlot = ({ points, xLabel, yLabel, height = 260, identityLine = false, domain }: ScatterPlotProps) => {
  const diag = domain ? [{ x: domain[0], y: domain[0] }, { x: domain[1], y: domain[1] }] : []
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ScatterChart margin={{ top: 8, right: 12, bottom: 22, left: 4 }}>
        <CartesianGrid stroke={CHART_COLORS.grid} />
        <XAxis type="number" dataKey="x" name={xLabel} domain={domain ?? ['auto', 'auto']} {...AXIS_PROPS} label={{ value: xLabel, position: 'insideBottom', offset: -14, fontSize: 12, fill: CHART_COLORS.navy }} />
        <YAxis type="number" dataKey="y" name={yLabel} domain={domain ?? ['auto', 'auto']} {...AXIS_PROPS} width={44} label={{ value: yLabel, angle: -90, position: 'insideLeft', fontSize: 12, fill: CHART_COLORS.navy, style: { textAnchor: 'middle' } }} />
        <ZAxis range={[14, 14]} />
        <Tooltip {...TOOLTIP_PROPS} cursor={{ strokeDasharray: '3 3' }} formatter={(v) => Number(v).toFixed(2)} />
        <Scatter data={points} fill={CHART_COLORS.primary} fillOpacity={0.35} isAnimationActive={false} />
        {identityLine && <Scatter data={diag} line={{ stroke: CHART_COLORS.risk, strokeDasharray: '5 4' }} shape={() => <g />} legendType="none" isAnimationActive={false} />}
      </ScatterChart>
    </ResponsiveContainer>
  )
}
