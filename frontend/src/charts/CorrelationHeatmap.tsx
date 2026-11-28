import { columnLabel } from '../config/features'
import type { CorrelationMatrix } from '../types'
import { correlationColor } from '../utils/format'

interface CorrelationHeatmapProps {
  data: CorrelationMatrix
  /** Use raw column names (as in the dataset) instead of display labels. */
  rawNames?: boolean
}

export const CorrelationHeatmap = ({ data, rawNames = false }: CorrelationHeatmapProps) => {
  const name = (c: string) => (rawNames ? c : columnLabel(c))
  const n = data.columns.length

  return (
    <div className="flex gap-4">
      <div className="min-w-0 flex-1 overflow-x-auto">
        <table className="w-full border-separate border-spacing-[3px] text-[11px]" aria-label="Correlation matrix">
          <thead>
            <tr>
              <th />
              {data.columns.map((c) => (
                <th key={c} scope="col" className="relative h-20 min-w-[34px] font-medium text-slate-600">
                  <span className="absolute right-1/2 bottom-1 origin-bottom-right rotate-45 whitespace-nowrap">{name(c)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.columns.map((row, i) => (
              <tr key={row}>
                <th scope="row" className="pr-2 text-right font-medium whitespace-nowrap text-slate-600">{name(row)}</th>
                {data.matrix[i].slice(0, n).map((r, j) => (
                  <td
                    key={data.columns[j]}
                    title={`${name(row)} × ${name(data.columns[j])}: r = ${r.toFixed(3)}`}
                    className="tabular h-8 rounded-[2px] text-center text-[10.5px] font-medium"
                    style={{ background: correlationColor(r), color: Math.abs(r) > 0.55 ? '#fff' : '#131a2b' }}
                  >
                    {r.toFixed(2)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="hidden w-8 shrink-0 flex-col items-center pt-20 sm:flex" aria-hidden>
        <span className="text-[10px] text-slate-500">1.0</span>
        <div className="my-1 w-3 flex-1 rounded-sm" style={{ background: `linear-gradient(${correlationColor(1)}, ${correlationColor(0)}, ${correlationColor(-1)})` }} />
        <span className="text-[10px] text-slate-500">−1.0</span>
      </div>
    </div>
  )
}
