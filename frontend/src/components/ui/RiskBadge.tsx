import type { RiskCategory } from '../../types'

export const RISK_COLORS: Record<RiskCategory, string> = {
  'Low Risk': '#1f8a4c',
  'Medium Risk': '#d98f1c',
  'High Risk': '#c93a3a',
}

const STYLES: Record<RiskCategory, string> = {
  'Low Risk': 'bg-green-50 text-green-800',
  'Medium Risk': 'bg-amber-50 text-amber-800',
  'High Risk': 'bg-red-50 text-red-800',
}

export const RiskBadge = ({ risk }: { risk: RiskCategory }) => (
  <span className={`inline-flex rounded-sm px-1.5 py-0.5 text-xs font-medium ${STYLES[risk]}`}>{risk}</span>
)

export const PlacementBadge = ({ status }: { status: string }) => (
  <span className={`inline-flex rounded-sm px-1.5 py-px text-xs ${status === 'Placed' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
    {status}
  </span>
)
