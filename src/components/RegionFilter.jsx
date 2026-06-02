import React from 'react'

const REGIONS = [
  'All Regions',
  'Central Valley',
  'Lower Columbia River',
  'Middle Columbia River',
  'N CA - S Oregon',
  'N Central California Coast',
  'Oregon Coast',
  'Ozette Lake',
  'Puget Sound',
  'S. California - S. Central CA Coast',
  'Snake River',
  'Upper Columbia River',
  'Willamette River',
]

export default function RegionFilter({ value, onChange }) {
  return (
    <div style={{
      position: 'fixed', top: 10, left: '50%', transform: 'translateX(-50%)', zIndex: 200,
    }}>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        style={{
          background: 'rgba(26,58,94,0.88)',
          border: '1.5px solid rgba(126,184,224,0.3)',
          borderRadius: 8,
          padding: '7px 12px',
          fontSize: 12,
          fontWeight: 500,
          color: '#ffffff',
          cursor: 'pointer',
          backdropFilter: 'blur(8px)',
          fontFamily: 'inherit',
          boxShadow: '0 1px 6px rgba(0,0,0,0.25)',
          appearance: 'none',
          paddingRight: 28,
          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%237eb8e0'/%3E%3C/svg%3E")`,
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'right 10px center',
          minWidth: 200,
        }}
      >
        {REGIONS.map(r => (
          <option key={r} value={r}>{r}</option>
        ))}
      </select>
    </div>
  )
}
