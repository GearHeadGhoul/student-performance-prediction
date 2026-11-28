export const CHART_COLORS = {
  primary: '#3c66c4',
  primaryDark: '#2c53b0',
  primaryLight: '#8ba6e0',
  navy: '#131a2b',
  grid: '#eceef2',
  axis: '#6b7280',
  ok: '#1f8a4c',
  warn: '#d98f1c',
  risk: '#c93a3a',
}

export const AXIS_PROPS = {
  stroke: '#d1d5db',
  tick: { fontSize: 11, fill: CHART_COLORS.axis },
  tickLine: false,
} as const

export const TOOLTIP_PROPS = {
  contentStyle: {
    borderRadius: 4,
    border: '1px solid #e1e4e9',
    boxShadow: '0 2px 6px rgba(15, 23, 42, 0.06)',
    fontSize: 12,
    padding: '6px 10px',
  },
  labelStyle: { color: CHART_COLORS.navy, fontWeight: 500, marginBottom: 2 },
  cursor: { fill: 'rgba(60, 102, 196, 0.06)' },
} as const

/** Skip chart animations when the OS asks for reduced motion. */
export const ANIMATE = typeof window === 'undefined' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches
