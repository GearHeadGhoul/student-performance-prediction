import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { RocPoint } from '../types'
import { AXIS_PROPS, CHART_COLORS, TOOLTIP_PROPS } from './theme'

export const RocCurveChart = ({ points, auc, height = 280 }: { points: RocPoint[]; auc: number; height?: number }) => {
  const data = points.map((p) => ({ ...p, chance: p.fpr }))
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 22, left: 4 }}>
        <CartesianGrid stroke={CHART_COLORS.grid} />
        <XAxis type="number" dataKey="fpr" domain={[0, 1]} {...AXIS_PROPS} tickFormatter={(v: number) => v.toFixed(1)} label={{ value: 'False positive rate', position: 'insideBottom', offset: -14, fontSize: 12, fill: CHART_COLORS.navy }} />
        <YAxis type="number" domain={[0, 1]} {...AXIS_PROPS} width={40} tickFormatter={(v: number) => v.toFixed(1)} label={{ value: 'True positive rate', angle: -90, position: 'insideLeft', fontSize: 12, fill: CHART_COLORS.navy, style: { textAnchor: 'middle' } }} />
        <Tooltip {...TOOLTIP_PROPS} labelFormatter={(v) => `FPR ${Number(v).toFixed(3)}`} formatter={(v, n) => [Number(v).toFixed(3), n === 'tpr' ? 'TPR' : 'Chance']} />
        <Line type="linear" dataKey="chance" stroke="#94a3b8" strokeDasharray="5 4" dot={false} isAnimationActive={false} />
        <Line type="linear" dataKey="tpr" name={`ROC (AUC ${auc.toFixed(3)})`} stroke={CHART_COLORS.primaryDark} strokeWidth={2.5} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  )
}
