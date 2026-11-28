import { formatNumber } from '../utils/format'

interface ConfusionMatrixProps {
  labels: string[]
  matrix: number[][]
}

/** Rows are actual classes, columns are predicted classes. */
export const ConfusionMatrix = ({ labels, matrix }: ConfusionMatrixProps) => {
  const max = Math.max(...matrix.flat())
  return (
    <div className="overflow-x-auto">
      <table className="mx-auto border-separate border-spacing-1.5 text-sm">
        <thead>
          <tr>
            <th />
            <th colSpan={labels.length} className="pb-1 text-xs font-medium text-slate-500">Predicted</th>
          </tr>
          <tr>
            <th />
            {labels.map((l) => (
              <th key={l} className="px-2 text-xs font-medium text-navy-900">{l}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, i) => {
            const rowTotal = row.reduce((a, b) => a + b, 0)
            return (
              <tr key={labels[i]}>
                <th scope="row" className="pr-2 text-right text-xs font-medium whitespace-nowrap text-navy-900">
                  <span className="mr-1 font-medium text-slate-500">Actual</span>
                  {labels[i]}
                </th>
                {row.map((v, j) => {
                  const intensity = max ? v / max : 0
                  const correct = i === j
                  return (
                    <td
                      key={labels[j]}
                      className="h-20 w-32 rounded-sm text-center"
                      style={{
                        background: correct ? `rgba(37, 87, 224, ${0.12 + 0.75 * intensity})` : `rgba(229, 72, 77, ${0.08 + 0.5 * intensity})`,
                        color: correct && intensity > 0.5 ? '#fff' : '#131a2b',
                      }}
                    >
                      <div className="tabular font-mono text-xl font-medium">{formatNumber(v)}</div>
                      <div className="text-[11px] opacity-80">{rowTotal ? ((v / rowTotal) * 100).toFixed(1) : 0}% of row</div>
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
