export const formatNumber = (value: number, digits = 0): string =>
  value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })

export const formatPercent = (fraction: number, digits = 2): string =>
  `${(fraction * 100).toFixed(digits)}%`

export const formatSigned = (value: number, digits = 2): string =>
  `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(digits)}`

/** Interpolates a diverging blue (positive) / red (negative) colour for correlations. */
export const correlationColor = (r: number): string => {
  const strength = Math.min(1, Math.abs(r))
  if (r >= 0) {
    // white to brand blue
    const mix = (from: number, to: number) => Math.round(from + (to - from) * strength)
    return `rgb(${mix(248, 44)}, ${mix(249, 83)}, ${mix(252, 176)})`
  }
  const mix = (from: number, to: number) => Math.round(from + (to - from) * strength)
  return `rgb(${mix(252, 201)}, ${mix(248, 58)}, ${mix(248, 58)})`
}

export const correlationStrength = (r: number): string => {
  const a = Math.abs(r)
  if (a >= 0.7) return 'strong'
  if (a >= 0.4) return 'moderate'
  if (a >= 0.2) return 'weak'
  return 'very weak'
}
