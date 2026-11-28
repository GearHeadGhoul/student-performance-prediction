import { BarChart3, Calculator, Home, Info, Sigma, Table2, type LucideIcon } from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  keywords: string
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Overview', icon: Home, keywords: 'dashboard kpi home summary risk heatmap' },
  { to: '/predict', label: 'Predict', icon: Calculator, keywords: 'student predictions form exam score placement risk' },
  { to: '/dataset', label: 'Dataset', icon: Table2, keywords: 'explorer records table csv download filter rows columns' },
  { to: '/models', label: 'Models', icon: BarChart3, keywords: 'performance metrics mae rmse r2 accuracy recall roc confusion cross-validation' },
  { to: '/statistics', label: 'Statistics', icon: Sigma, keywords: 'insights correlation distribution scatter box plot mean median' },
  { to: '/about', label: 'About', icon: Info, keywords: 'project methodology limitations problem statement objectives' },
]
