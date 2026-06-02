import React, { useEffect, useState, useMemo } from 'react'
import * as d3 from 'd3'

const W = 300
const H = 120
const M = { top: 10, right: 14, bottom: 22, left: 32 }
const iW = W - M.left - M.right
const iH = H - M.top - M.bottom

export default function OrcaPanel({ year }) {
  const [data, setData] = useState([])

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}orca_population.json`).then(r => r.json()).then(setData)
  }, [])

  const { linePath, xScale, yScale, currentCount } = useMemo(() => {
    if (!data.length) return {}
    const xScale = d3.scaleLinear().domain([1974, 2025]).range([0, iW])
    const yScale = d3.scaleLinear().domain([62, 104]).range([iH, 0])
    const line = d3.line()
      .x(d => xScale(d.year))
      .y(d => yScale(d.count))
      .curve(d3.curveCatmullRom)
    const linePath = line(data)
    const clampedYear = Math.max(1974, Math.min(year, 2025))
    const entry = data.find(d => d.year === clampedYear) || data[data.length - 1]
    return { linePath, xScale, yScale, currentCount: entry?.count }
  }, [data, year])

  if (!data.length || !linePath) return null

  const clampedYear = Math.max(1974, Math.min(year, 2025))
  const mx = xScale(clampedYear)
  const my = yScale(currentCount)
  const labelLeft = mx > iW * 0.72

  return (
    <div style={{
      position: 'fixed', bottom: 80, left: 16, zIndex: 100,
      background: 'rgba(18,40,68,0.94)',
      border: '1px solid rgba(126,184,224,0.2)',
      borderRadius: 12,
      padding: '12px 14px 10px',
      width: W + M.left + M.right,
      boxShadow: '0 4px 20px rgba(0,0,0,0.35)',
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 6 }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: '#7eb8e0', letterSpacing: '0.04em' }}>
          SOUTHERN RESIDENT KILLER WHALES
        </span>
      </div>

      {/* Context */}
      <p style={{ margin: '0 0 10px', fontSize: 10.5, color: 'rgba(200,220,240,0.75)', lineHeight: 1.5 }}>
        Southern Residents eat primarily Chinook salmon. Their population tracks salmon availability in the Salish Sea.
      </p>

      {/* Chart */}
      <svg width={W} height={H + M.top + M.bottom} style={{ overflow: 'visible' }}>
        <g transform={`translate(${M.left},${M.top})`}>
          {/* Grid + Y axis */}
          {[70, 80, 90, 100].map(v => (
            <g key={v} transform={`translate(0,${yScale(v)})`}>
              <line x1={0} x2={iW} stroke="rgba(0,0,0,0.06)" strokeDasharray="3,4" />
              <text x={-8} dy="0.35em" textAnchor="end" fontSize={9} fill="rgba(126,184,224,0.5)">{v}</text>
            </g>
          ))}

          {/* X axis labels */}
          {[1974, 1985, 1995, 2005, 2015, 2025].map(y => (
            <text key={y} x={xScale(y)} y={iH + 14} textAnchor="middle" fontSize={9} fill="rgba(126,184,224,0.5)">{y}</text>
          ))}

          {/* Area fill under line */}
          <path
            d={linePath + ` L${xScale(2025)},${iH} L${xScale(1974)},${iH} Z`}
            fill="#7eb8e0"
            opacity={0.06}
          />

          {/* Line */}
          <path d={linePath} fill="none" stroke="#7eb8e0" strokeWidth={2} strokeLinejoin="round" />

          {/* Vertical marker */}
          <line
            x1={mx} x2={mx} y1={0} y2={iH}
            stroke="#7eb8e0" strokeWidth={1.5}
            strokeDasharray="4,3" opacity={0.5}
          />

          {/* Dot at current year */}
          <circle cx={mx} cy={my} r={4.5} fill="#7eb8e0" />
          <circle cx={mx} cy={my} r={7} fill="#7eb8e0" opacity={0.15} />

          {/* Count label */}
          <text
            x={labelLeft ? mx - 10 : mx + 10}
            y={my - 10}
            textAnchor={labelLeft ? 'end' : 'start'}
            fontSize={11}
            fontWeight={700}
            fill="#7eb8e0"
          >
            {currentCount} Southern Residents
          </text>
        </g>
      </svg>
    </div>
  )
}
