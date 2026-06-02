import React from 'react'

const STATES = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'In Process' },
  { key: 'completed', label: 'Completed' },
]

export default function StatusToggle({ value, onChange }) {
  return (
    <div style={{
      position: 'fixed', top: 68, right: 16, zIndex: 100,
      display: 'flex', flexDirection: 'column', gap: 6,
    }}>
      {STATES.map(s => {
        const on = value === s.key
        return (
          <button
            key={s.key}
            onClick={() => onChange(s.key)}
            style={{
              background: on ? '#2b6896' : 'rgba(26,58,94,0.7)',
              border: `1.5px solid ${on ? '#7eb8e0' : 'rgba(255,255,255,0.15)'}`,
              borderRadius: 20,
              color: on ? '#fff' : 'rgba(255,255,255,0.45)',
              padding: '5px 14px',
              fontSize: 12,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.2s',
              whiteSpace: 'nowrap',
              backdropFilter: 'blur(8px)',
              fontFamily: 'inherit',
              boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
            }}
          >
            {s.label}
          </button>
        )
      })}
    </div>
  )
}
