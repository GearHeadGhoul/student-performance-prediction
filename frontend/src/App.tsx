import { Link, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { EmptyState } from './components/ui/StateViews'
import { AboutPage } from './pages/AboutPage'
import { DatasetPage } from './pages/DatasetPage'
import { ModelsPage } from './pages/ModelsPage'
import { OverviewPage } from './pages/OverviewPage'
import { PredictPage } from './pages/PredictPage'
import { StatisticsPage } from './pages/StatisticsPage'

const NotFound = () => (
  <div className="py-16">
    <EmptyState title="Page not found" hint="The page you requested does not exist." />
    <p className="text-center"><Link to="/" className="text-sm font-medium text-brand-600 hover:underline">Back to the dashboard</Link></p>
  </div>
)

export const App = () => (
  <Routes>
    <Route element={<AppLayout />}>
      <Route index element={<OverviewPage />} />
      <Route path="predict" element={<PredictPage />} />
      <Route path="dataset" element={<DatasetPage />} />
      <Route path="models" element={<ModelsPage />} />
      <Route path="statistics" element={<StatisticsPage />} />
      <Route path="about" element={<AboutPage />} />
      <Route path="*" element={<NotFound />} />
    </Route>
  </Routes>
)
