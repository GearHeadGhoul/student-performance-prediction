import type { ReactNode } from 'react'
import { Card } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { useAsync } from '../hooks/useAsync'
import { api } from '../services/api'
import { formatNumber, formatPercent } from '../utils/format'

const Bullets = ({ items }: { items: ReactNode[] }) => (
  <ul className="list-disc space-y-1.5 pl-4 text-[13.5px] leading-relaxed text-slate-700 marker:text-slate-400">
    {items.map((item, i) => (
      <li key={i}>{item}</li>
    ))}
  </ul>
)

const STACK = [
  ['Frontend', 'React 19, TypeScript, Vite, Tailwind CSS 4, Recharts, React Router'],
  ['Backend', 'Python, FastAPI, Pydantic, Uvicorn'],
  ['Modelling', 'scikit-learn pipelines, cross-validation, permutation importance; joblib for the saved models'],
  ['Analysis', 'pandas, NumPy, Matplotlib, Seaborn'],
]

const DatasetFacts = () => {
  const summary = useAsync(() => api.datasetSummary())
  const s = summary.data
  if (!s) return <p className="text-sm text-slate-500">{summary.error ? `Couldn't load dataset figures: ${summary.error.message}` : 'Loading'}</p>
  return (
    <div className="space-y-2 text-[13.5px] leading-relaxed text-slate-700">
      <p>
        <code>student_performance.csv</code> has {formatNumber(s.n_records)} rows, {s.n_columns} columns and{' '}
        {s.missing_values === 0 ? 'no missing values' : `${formatNumber(s.missing_values)} missing values`}.
      </p>
      <p>
        Inputs: <code>study_hours</code>, <code>attendance</code>, <code>sleep_hours</code>, <code>internet_usage</code>,{' '}
        <code>assignments_completed</code> and <code>previous_score</code>, all whole numbers.
      </p>
      <p>
        Targets: <code>exam_score</code> (mean {s.avg_exam_score.toFixed(2)}) and <code>placement_status</code>.{' '}
        {formatNumber(s.placement_counts.Placed)} students are Placed and {formatNumber(s.placement_counts['Not Placed'])} are not, a{' '}
        {formatPercent(s.placement_rate, 1)} placement rate. That imbalance shapes how the classifier is chosen.
      </p>
    </div>
  )
}

export const AboutPage = () => (
  <>
    <PageHeader title="About" subtitle="Student Performance Prediction Using Statistical Machine Learning" />
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <Card title="Problem" className="xl:col-span-2">
        <div className="max-w-3xl space-y-2 text-[13.5px] leading-relaxed text-slate-700">
          <p>
            Teachers usually find out a student is struggling when the bad result is already on record. By then there isn't much time left to
            help.
          </p>
          <p>
            Schools already collect study time, attendance, sleep, internet use, assignment counts and past scores. This project trains two
            models on those six numbers. One estimates the exam score and the other the chance of placement, so a teacher can see who might
            need support while there's still time to give it.
          </p>
          <p>A prediction is a reason to talk to a student. It isn't a grade, and it shouldn't be used to rank anyone.</p>
        </div>
      </Card>

      <Card title="Objectives">
        <Bullets
          items={[
            'Validate the supplied dataset and describe it with summary statistics and plots.',
            'Predict exam score (regression) and placement (classification) as two separate tasks, with no target leakage.',
            'Compare models with cross-validation, then score the chosen one once on a held-out test set.',
            'Show which inputs each prediction leans on, without claiming cause and effect.',
            'Put the data, the evaluation and a prediction form in one web app.',
          ]}
        />
      </Card>

      <Card title="Dataset">
        <DatasetFacts />
      </Card>

      <Card title="Method" className="xl:col-span-2">
        <ol className="grid grid-cols-1 gap-3 text-[13px] text-slate-700 md:grid-cols-2 xl:grid-cols-3">
          {[
            ['Validate', 'Check columns, types, missing values, duplicates, ranges and labels. Problems are reported; no rows are dropped.'],
            ['Split', 'One 80/20 split, random_state 42, stratified on placement_status. Both tasks share it.'],
            ['Pre-process', 'StandardScaler sits inside the pipeline, so it only ever sees training folds.'],
            ['Compare', 'Regression: linear, ridge, decision tree, random forest and gradient boosting against a mean baseline. Classification: logistic regression and the same three tree models against a majority-class baseline.'],
            ['Select', 'Five-fold CV on the training set. Pick the simplest model within one standard error of the best. Classification is ranked by balanced accuracy.'],
            ['Evaluate', 'Score the chosen models once on the test set, then compute permutation importance and per-prediction contributions.'],
          ].map(([title, text], i) => (
            <li key={title} className="rounded border border-line p-3">
              <p className="font-medium text-navy-900"><span className="mr-1.5 font-mono text-slate-400">{i + 1}</span>{title}</p>
              <p className="mt-1 leading-relaxed">{text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-[13px] text-slate-700">
          Risk bands come from the predicted exam score: high below 60, medium from 60 to 75, low from 75. They're our starting point, set by
          environment variables, and should be agreed with teachers before anyone relies on them.
        </p>
      </Card>

      <Card title="Stack">
        <dl className="space-y-2.5 text-[13.5px]">
          {STACK.map(([k, v]) => (
            <div key={k}>
              <dt className="font-medium text-navy-900">{k}</dt>
              <dd className="text-slate-600">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card title="Limitations">
        <Bullets
          items={[
            'No names, IDs, demographics, per-subject marks or attendance history.',
            'Observational data. A correlation here is not evidence that changing a habit changes a score.',
            'About a third of exam scores are exactly 100, so the models can\'t rank the top students.',
            'Placement is exactly exam score ≥ 70 in this data, so the placement model is really predicting whether a score clears 70.',
            'Never tested on a real school\'s students.',
          ]}
        />
      </Card>

      <Card title="Next steps">
        <Bullets
          items={[
            'Retrain and test on consented records from a real school, collected over several terms.',
            'Check error rates across student groups before anyone uses this for real.',
            'Set the risk cut-offs with teachers and track whether flagged students got help.',
            'Report prediction intervals, and use censored regression for the 100-point cap.',
          ]}
        />
      </Card>

      <Card title="Responsible use">
        <p className="text-[13.5px] leading-relaxed text-slate-700">
          Use a prediction as one input next to a teacher's own judgement and a conversation with the student. Don't use it for grading,
          admissions or discipline.
        </p>
      </Card>
    </div>
  </>
)
