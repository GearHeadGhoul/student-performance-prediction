/**
 * Shared data contracts between the React frontend and the FastAPI backend.
 * Field names mirror the backend responses and the original CSV columns exactly.
 */

export const FEATURE_NAMES = [
  'study_hours',
  'attendance',
  'sleep_hours',
  'internet_usage',
  'assignments_completed',
  'previous_score',
] as const

export type FeatureName = (typeof FEATURE_NAMES)[number]

export type NumericColumn = FeatureName | 'exam_score'

export type StudentFeatures = Record<FeatureName, number>

export type PlacementStatus = 'Placed' | 'Not Placed'

export interface StudentRecord extends StudentFeatures {
  exam_score: number
  placement_status: PlacementStatus
}

/** A dataset row plus its position in the original CSV (display only, not a feature). */
export interface DatasetRow extends StudentRecord {
  row_index: number
}

export interface ColumnInfo {
  name: string
  dtype: string
  role: 'feature' | 'target'
  missing: number
}

export interface DatasetSummary {
  n_records: number
  n_columns: number
  missing_values: number
  duplicate_rows: number
  avg_exam_score: number
  avg_attendance: number
  placement_rate: number
  placement_counts: Record<PlacementStatus, number>
  columns: ColumnInfo[]
}

export type SortOrder = 'asc' | 'desc'

export interface DatasetQuery {
  page: number
  page_size: number
  search?: string
  placement_status?: PlacementStatus | ''
  sort_by?: NumericColumn | ''
  sort_order?: SortOrder
}

export interface DatasetPage {
  page: number
  page_size: number
  total: number
  total_pages: number
  rows: DatasetRow[]
}

export interface HistogramBin {
  label: string
  bin_start: number
  bin_end: number
  count: number
}

export interface DescriptiveStat {
  column: NumericColumn
  count: number
  mean: number
  median: number
  std: number
  min: number
  q1: number
  q3: number
  max: number
}

export interface CorrelationMatrix {
  columns: NumericColumn[]
  matrix: number[][]
}

export interface TargetCorrelation {
  feature: FeatureName
  pearson: number
  spearman: number
}

export interface ScatterPoint {
  x: number
  y: number
}

export interface BinnedMean {
  label: string
  mean_exam_score: number
  count: number
}

export interface RelationshipData {
  feature: FeatureName
  pearson: number
  sample: ScatterPoint[]
  binned_means: BinnedMean[]
}

export interface BoxStats {
  group: string
  count: number
  min: number
  q1: number
  median: number
  q3: number
  max: number
  mean: number
  whisker_low: number
  whisker_high: number
  n_outliers: number
}

export interface OutlierReport {
  column: NumericColumn
  lower_fence: number
  upper_fence: number
  n_outliers: number
}

export type InsightKind = 'info' | 'trend' | 'warning' | 'stat'

export interface Insight {
  id: string
  kind: InsightKind
  text: string
}

export interface Statistics {
  descriptive: DescriptiveStat[]
  correlation: CorrelationMatrix
  target_correlations: TargetCorrelation[]
  histograms: Record<NumericColumn, HistogramBin[]>
  exam_score_distribution: HistogramBin[]
  relationships: RelationshipData[]
  exam_score_by_placement: BoxStats[]
  outliers: OutlierReport[]
  exam_score_at_100: number
  insights: Insight[]
}

export interface RegressionScores {
  mae: number
  rmse: number
  r2: number
}

export interface RegressionComparisonRow {
  model: string
  cv_mae_mean: number
  cv_mae_std: number
  cv_rmse_mean: number
  cv_rmse_std: number
  cv_r2_mean: number
  cv_r2_std: number
  fit_time_mean: number
}

export interface ClassificationScores {
  accuracy: number
  balanced_accuracy: number
  precision: number
  recall: number
  f1: number
  roc_auc: number
  recall_not_placed: number
  precision_not_placed: number
}

export interface ClassificationComparisonRow {
  model: string
  cv_accuracy_mean: number
  cv_accuracy_std: number
  cv_balanced_accuracy_mean: number
  cv_precision_mean: number
  cv_recall_mean: number
  cv_f1_mean: number
  cv_roc_auc_mean: number
  cv_roc_auc_std: number
  cv_recall_not_placed_mean: number
  fit_time_mean: number
}

export interface ClassReportRow {
  label: string
  precision: number
  recall: number
  f1: number
  support: number
}

export interface RocPoint {
  fpr: number
  tpr: number
}

export interface ActualPredictedPoint {
  actual: number
  predicted: number
}

export interface RegressionResults {
  selected_model: string
  selection_rationale: string
  cv_folds: number
  comparison: RegressionComparisonRow[]
  baseline_test_metrics: RegressionScores
  test_metrics: RegressionScores
  actual_vs_predicted: ActualPredictedPoint[]
  residual_histogram: HistogramBin[]
}

export interface ClassificationResults {
  selected_model: string
  selection_rationale: string
  cv_folds: number
  positive_label: PlacementStatus
  comparison: ClassificationComparisonRow[]
  baseline_test_metrics: ClassificationScores
  test_metrics: ClassificationScores
  confusion_matrix: { labels: PlacementStatus[]; matrix: number[][] }
  classification_report: ClassReportRow[]
  roc_curve: RocPoint[]
}

export interface ModelMetrics {
  trained_at: string
  dataset_rows: number
  train_size: number
  test_size: number
  random_state: number
  features: FeatureName[]
  regression: RegressionResults
  classification: ClassificationResults
}

export interface ImportanceItem {
  feature: FeatureName
  importance_mean: number
  importance_std: number
}

export interface ModelBasedImportance {
  kind: string
  items: { feature: FeatureName; value: number }[]
}

export interface ImportanceSet {
  model: string
  method: string
  metric: string
  items: ImportanceItem[]
  /** Coefficients (linear models) or impurity importances (trees); null for other estimators. */
  model_based?: ModelBasedImportance | null
}

export interface SavedFigure {
  file: string
  title: string
  caption: string
  group: 'eda' | 'model'
  url: string
}

export interface FeatureImportance {
  regression: ImportanceSet
  classification: ImportanceSet
}

export type RiskCategory = 'Low Risk' | 'Medium Risk' | 'High Risk'

export interface RiskThresholds {
  high_risk_below: number
  medium_risk_below: number
}

export interface RiskOverview {
  basis: string
  thresholds: RiskThresholds
  counts: Record<RiskCategory, number>
  total: number
}

export interface FeatureContribution {
  feature: FeatureName
  value: number
  reference_value: number
  contribution: number
}

export interface ExamScorePrediction {
  predicted_exam_score: number
  risk_category: RiskCategory
  risk_thresholds: RiskThresholds
  model_name: string
  model_test_mae: number
  model_test_r2: number
  contributions: FeatureContribution[]
  explanation: string
}

export interface PlacementPrediction {
  predicted_status: PlacementStatus
  probability_placed: number
  probability_not_placed: number
  decision_threshold: number
  model_name: string
  model_test_recall_not_placed: number
  contributions: FeatureContribution[]
  explanation: string
}

export interface HealthStatus {
  status: 'ok' | 'degraded'
  dataset_loaded: boolean
  models_loaded: boolean
}
