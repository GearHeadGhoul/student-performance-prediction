import type { BoxStats } from '../types'
import { formatNumber } from '../utils/format'

interface BoxPlotChartProps {
  groups: BoxStats[]
  valueLabel: string
  domain?: [number, number]
  colors?: string[]
}

/** Horizontal box-and-whisker plot (Tukey whiskers at 1.5 × IQR) in plain SVG. */
export const BoxPlotChart = ({ groups, valueLabel, domain, colors = ['#3c66c4', '#c93a3a'] }: BoxPlotChartProps) => {
  const lo = domain?.[0] ?? Math.min(...groups.map((g) => g.min))
  const hi = domain?.[1] ?? Math.max(...groups.map((g) => g.max))
  const width = 640
  const left = 96
  const right = 20
  const rowH = 64
  const top = 12
  const height = top + groups.length * rowH + 40
  const x = (v: number) => left + ((v - lo) / (hi - lo || 1)) * (width - left - right)
  const ticks = Array.from({ length: 6 }, (_, i) => lo + ((hi - lo) * i) / 5)

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="mx-auto w-full max-w-3xl" role="img" aria-label={`Box plot of ${valueLabel} by group`}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={top} y2={height - 34} stroke="#eceef2" />
          <text x={x(t)} y={height - 18} textAnchor="middle" fontSize="12" fill="#6b7280">{formatNumber(t, 0)}</text>
        </g>
      ))}
      <text x={(left + width - right) / 2} y={height - 2} textAnchor="middle" fontSize="12" fill="#131a2b">{valueLabel}</text>
      {groups.map((g, i) => {
        const cy = top + i * rowH + rowH / 2
        const color = colors[i % colors.length]
        return (
          <g key={g.group}>
            <title>{`${g.group} (n=${g.count}): median ${g.median.toFixed(1)}, IQR ${g.q1.toFixed(1)}–${g.q3.toFixed(1)}, mean ${g.mean.toFixed(1)}, ${g.n_outliers} outliers`}</title>
            <text x={left - 12} y={cy + 4} textAnchor="end" fontSize="13" fontWeight="500" fill="#131a2b">{g.group}</text>
            <line x1={x(g.whisker_low)} x2={x(g.whisker_high)} y1={cy} y2={cy} stroke={color} strokeWidth="1.5" />
            <line x1={x(g.whisker_low)} x2={x(g.whisker_low)} y1={cy - 9} y2={cy + 9} stroke={color} strokeWidth="1.5" />
            <line x1={x(g.whisker_high)} x2={x(g.whisker_high)} y1={cy - 9} y2={cy + 9} stroke={color} strokeWidth="1.5" />
            <rect x={x(g.q1)} y={cy - 18} width={Math.max(2, x(g.q3) - x(g.q1))} height={36} rx="4" fill={color} fillOpacity="0.15" stroke={color} strokeWidth="1.5" />
            <line x1={x(g.median)} x2={x(g.median)} y1={cy - 18} y2={cy + 18} stroke={color} strokeWidth="3" />
            <circle cx={x(g.mean)} cy={cy} r="3.5" fill="#fff" stroke="#131a2b" strokeWidth="1.5" />
          </g>
        )
      })}
    </svg>
  )
}
