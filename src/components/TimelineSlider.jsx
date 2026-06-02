import React, { useEffect, useRef } from 'react'

const MIN_YEAR = 2000
const MAX_YEAR = 2025

export default function TimelineSlider({ year, setYear, playing, setPlaying }) {
  const intervalRef = useRef(null)

  useEffect(() => {
    if (playing) {
      intervalRef.current = setInterval(() => {
        setYear(y => {
          if (y >= MAX_YEAR) { setPlaying(false); return y }
          return y + 1
        })
      }, 800)
    } else {
      clearInterval(intervalRef.current)
    }
    return () => clearInterval(intervalRef.current)
  }, [playing, setYear, setPlaying])

  const years = []
  for (let y = MIN_YEAR; y <= MAX_YEAR; y += 5) years.push(y)

  return (
    <div style={{
      position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 100,
      background: '#1a3a5e',
      borderTop: '2px solid #2b6896',
      padding: '10px 24px 14px',
      boxShadow: '0 -2px 8px rgba(0,0,0,0.25)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, maxWidth: 900, margin: '0 auto' }}>
        <button
          onClick={() => setPlaying(p => !p)}
          style={{
            background: '#2b6896',
            border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: '50%', width: 38, height: 38,
            color: '#ffffff', cursor: 'pointer', fontSize: 14,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
            transition: 'background 0.2s',
          }}
        >
          {playing ? '⏸' : '▶'}
        </button>

        <div style={{
          fontSize: 28, fontWeight: 800, color: '#ffffff',
          width: 68, flexShrink: 0, letterSpacing: '0.02em',
        }}>
          {year}
        </div>

        <div style={{ flex: 1, position: 'relative' }}>
          <input
            type="range"
            min={MIN_YEAR}
            max={MAX_YEAR}
            value={year}
            onChange={e => setYear(Number(e.target.value))}
            style={{ width: '100%', accentColor: '#7eb8e0', cursor: 'pointer', height: 4 }}
          />
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            marginTop: 4, fontSize: 10, color: '#7eb8e0', letterSpacing: '0.05em',
          }}>
            {years.map(y => <span key={y}>{y}</span>)}
          </div>
        </div>
      </div>
    </div>
  )
}
