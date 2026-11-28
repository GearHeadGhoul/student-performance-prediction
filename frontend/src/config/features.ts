import type { FeatureName, NumericColumn } from '../types'

export interface FeatureMeta {
  name: FeatureName
  label: string
  unit: string
  min: number
  max: number
  step: number
  help: string
}

/**
 * Input ranges for the prediction form. They match the observed range of the
 * supplied dataset; values outside them would be extrapolation for the model.
 * Every feature is recorded in whole units, so the controls step by 1.
 */
export const FEATURES: FeatureMeta[] = [
  { name: 'study_hours', label: 'Study hours', unit: 'hrs/day', min: 1, max: 11, step: 1, help: 'Average daily self-study time.' },
  { name: 'attendance', label: 'Attendance', unit: '%', min: 40, max: 100, step: 1, help: 'Class attendance percentage.' },
  { name: 'sleep_hours', label: 'Sleep hours', unit: 'hrs/day', min: 4, max: 9, step: 1, help: 'Average nightly sleep.' },
  { name: 'internet_usage', label: 'Internet usage', unit: 'hrs/day', min: 1, max: 11, step: 1, help: 'Average daily recreational internet use.' },
  { name: 'assignments_completed', label: 'Assignments completed', unit: 'of 20', min: 0, max: 20, step: 1, help: 'Number of assignments submitted.' },
  { name: 'previous_score', label: 'Previous score', unit: '/ 100', min: 35, max: 95, step: 1, help: 'Score in the previous assessment.' },
]

const LABELS: Record<NumericColumn, string> = {
  study_hours: 'Study hours',
  attendance: 'Attendance',
  sleep_hours: 'Sleep hours',
  internet_usage: 'Internet usage',
  assignments_completed: 'Assignments',
  previous_score: 'Previous score',
  exam_score: 'Exam score',
}

export const columnLabel = (column: string): string =>
  LABELS[column as NumericColumn] ?? column

export const NUMERIC_COLUMNS: NumericColumn[] = [
  'study_hours',
  'attendance',
  'sleep_hours',
  'internet_usage',
  'assignments_completed',
  'previous_score',
  'exam_score',
]
