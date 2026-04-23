import { useState } from 'react'
import Highcharts from 'highcharts'
import HighchartsReactOfficial from 'highcharts-react-official'

// CJS/UMD interop: the bundle sets module.exports to an object with .default
const HighchartsReact = (HighchartsReactOfficial as any).default ?? HighchartsReactOfficial

// Beta-distribution-shaped curve: η(q) = K · q^α · (qEnd − q)^β
// α = p·n, β = (1−p)·n, p = qPeak/qEnd
// Single smooth formula — no joints, no kinks. `n` controls peak sharpness.
const X_MAX = 3000
const POINTS = 300

function makeCurve(
  qPeak: number,   // Q where efficiency peaks
  etaPeak: number, // peak efficiency %
  qEnd: number,    // Q where curve returns to 0
  n = 3,           // sharpness: higher = narrower/sharper peak
): [number, number][] {
  const p = qPeak / qEnd
  const alpha = p * n
  const beta = (1 - p) * n
  const K = etaPeak / (Math.pow(qPeak, alpha) * Math.pow(qEnd - qPeak, beta))
  return Array.from({ length: POINTS + 1 }, (_, i) => {
    const q = (X_MAX / POINTS) * i
    if (q <= 0 || q >= qEnd) return [q, 0]
    return [q, Math.max(0, K * Math.pow(q, alpha) * Math.pow(qEnd - q, beta))]
  })
}

type Curve = { label: string; color: string; qPeak: number; etaPeak: number; qEnd: number; n: number }

const INITIAL_CURVES: Curve[] = [
  { label: '1 + 2', color: '#1a56e8', qPeak: 1800, etaPeak: 64, qEnd: 3000, n: 1.5 },
  { label: '2 + 3', color: '#16a34a', qPeak: 1850, etaPeak: 57, qEnd: 2850, n: 1.5 },
  { label: '1 + 3', color: '#dc2626', qPeak: 1800, etaPeak: 51, qEnd: 2750, n: 1.5 },
]

export default function App() {
  const [curves, setCurves] = useState<Curve[]>(INITIAL_CURVES)

  function update(index: number, field: keyof Curve, value: string) {
    setCurves(prev => prev.map((c, i) =>
      i === index ? { ...c, [field]: field === 'label' || field === 'color' ? value : Number(value) } : c
    ))
  }

  const options: Highcharts.Options = {
    chart: { type: 'spline', height: 560, width: null as unknown as number },
    title: {
      text: 'COMBINACIÓN DE BOMBAS CENTRÍFUGAS – ALTURA CONSTANTE = 455 m',
      style: { fontWeight: 'bold', fontSize: '16px' },
    },
    xAxis: {
      title: { text: 'CAUDAL, Q (m³/h)' },
      min: 0,
      max: 3000,
      tickInterval: 500,
      gridLineWidth: 1,
      crosshair: {
        color: '#666',
        dashStyle: 'Dash',
        width: 1.5,
      },
    },
    yAxis: {
      title: { text: 'EFICIENCIA, η (%)' },
      min: 0,
      max: 100,
      tickInterval: 10,
      gridLineWidth: 1,
    },
    tooltip: {
      shared: true,
      useHTML: true,
      formatter() {
        const self = this as any
        const q: number = self.x
        const rows = ((self.points ?? []) as any[])
          .map(p => `<tr>
            <td style="color:${p.color};padding-right:8px">● ${p.series.name}</td>
            <td style="text-align:right"><b>${(p.y as number).toFixed(1)} %</b></td>
          </tr>`)
          .join('')
        return `<table>
          <tr><td colspan="2" style="font-weight:bold">
            Q = ${Highcharts.numberFormat(q, 0, '.', ',')} m³/h
          </td></tr>
          ${rows}
        </table>`
      },
    },
    plotOptions: {
      spline: { marker: { enabled: false } },
    },
    series: [
      // ── Main efficiency curves ──────────────────────────────────────
      ...curves.map(c => ({
        type: 'spline' as const,
        name: c.label,
        color: c.color,
        lineWidth: 2.5,
        data: makeCurve(c.qPeak, c.etaPeak, c.qEnd, c.n),
      })),
    ],
  }

  function copyAsCode() {
    navigator.clipboard.writeText(JSON.stringify(curves, null, 2))
  }

  return (
    <div style={{ maxWidth: 1000, margin: '40px auto', padding: '0 20px', boxSizing: 'border-box' }}>
      <HighchartsReact
        highcharts={Highcharts}
        options={options}
        containerProps={{ style: { width: '100%' } }}
      />

      <div style={{ display: 'flex', gap: 16, marginTop: 24 }}>
        {curves.map((c, i) => (
          <fieldset key={c.label} style={{ flex: 1, border: `2px solid ${c.color}`, borderRadius: 8, padding: '12px 16px' }}>
            <legend style={{ color: c.color, fontWeight: 700, padding: '0 6px' }}>{c.label}</legend>
            <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '8px 12px', alignItems: 'center' }}>
              <label htmlFor={`qPeak-${i}`}>Q peak (m³/h)</label>
              <input id={`qPeak-${i}`} type="number" value={c.qPeak} min={0} max={X_MAX}
                onChange={e => update(i, 'qPeak', e.target.value)}
                style={{ width: '100%' }} />

              <label htmlFor={`etaPeak-${i}`}>η peak (%)</label>
              <input id={`etaPeak-${i}`} type="number" value={c.etaPeak} min={0} max={100}
                onChange={e => update(i, 'etaPeak', e.target.value)}
                style={{ width: '100%' }} />

              <label htmlFor={`qEnd-${i}`}>Q end (m³/h)</label>
              <input id={`qEnd-${i}`} type="number" value={c.qEnd} min={0} max={X_MAX}
                onChange={e => update(i, 'qEnd', e.target.value)}
                style={{ width: '100%' }} />

              <label htmlFor={`n-${i}`}>Sharpness (n)</label>
              <input id={`n-${i}`} type="number" value={c.n} min={0.5} max={20} step={0.5}
                onChange={e => update(i, 'n', e.target.value)}
                style={{ width: '100%' }} />
            </div>
          </fieldset>
        ))}
      </div>

      <div style={{ marginTop: 16, textAlign: 'right' }}>
        <button type="button" onClick={copyAsCode} style={{ padding: '8px 16px', cursor: 'pointer' }}>
          Copy as code
        </button>
      </div>
    </div>
  )
}
