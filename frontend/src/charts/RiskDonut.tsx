import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { RISK_COLORS } from '../components/ui/RiskBadge'
import type { RiskCategory, RiskOverview } from '../types'
import { formatNumber } from '../utils/format'
import { ANIMATE, TOOLTIP_PROPS } from './theme'

const ORDER: RiskCategory[] = ['Low Risk', 'Medium Risk', 'High Risk']

export const RiskDonut = ({ overview }: { overview: RiskOverview }) => {
  const data = ORDER.map((name) => ({ name, value: overview.counts[name] }))
  const atRisk = overview.counts['Medium Risk'] + overview.counts['High Risk']
  const pct = overview.total ? (atRisk / overview.total) * 100 : 0
  const t = overview.thresholds

  const ranges: Record<RiskCategory, string> = {
    'Low Risk': `≥ ${t.medium_risk_below}`,
    'Medium Risk': `${t.high_risk_below}–${t.medium_risk_below}`,
    'High Risk': `< ${t.high_risk_below}`,
  }

  return (
    <div className="@container">
    <div className="flex flex-col items-center gap-5 @sm:flex-row">
      <div className="relative h-44 w-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie isAnimationActive={ANIMATE} data={data} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="100%" startAngle={90} endAngle={-270} stroke="#fff" strokeWidth={2}>
              {data.map((d) => <Cell key={d.name} fill={RISK_COLORS[d.name]} />)}
            </Pie>
            <Tooltip {...TOOLTIP_PROPS} formatter={(v) => [`${formatNumber(Number(v))} students`, 'Count']} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="tabular font-mono text-xl font-medium text-navy-900">{pct.toFixed(1)}%</span>
          <span className="text-xs text-slate-500">medium or high</span>
        </div>
      </div>
      <ul className="w-full min-w-0 space-y-3.5 text-sm">
        {ORDER.map((name) => (
          <li key={name} className="flex items-start gap-2.5">
            <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: RISK_COLORS[name] }} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-medium whitespace-nowrap text-navy-900">{name}</span>
                <span className="tabular whitespace-nowrap text-navy-900">{formatNumber(overview.counts[name])}</span>
              </span>
              <span className="flex justify-between gap-2 text-xs text-slate-500">
                <span>score {ranges[name]}</span>
                <span className="tabular">{overview.total ? ((overview.counts[name] / overview.total) * 100).toFixed(1) : 0}%</span>
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
    </div>
  )
}
