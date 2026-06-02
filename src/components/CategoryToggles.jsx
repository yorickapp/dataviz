import React from 'react'
import { CATEGORIES, categoryColor } from '../utils/colors.js'

const LAYER_PILLS = [
  { key: 'orca', label: 'Orca population', color: '#1a3a5e' },
  { key: 'bear', label: 'Black bear range', color: '#c47d3e' },
]

export default function CategoryToggles({ active, onToggle, layers, onLayerToggle }) {
  return (
    <div style={{
      position: 'fixed', left: 16, top: 68, zIndex: 100,
      display: 'flex', flexDirection: 'column', gap: 8,
    }}>
      {CATEGORIES.map(cat => {
        const on = active.has(cat)
        const color = categoryColor(cat)
        return (
          <Pill key={cat} label={cat} color={color} on={on} onClick={() => onToggle(cat)} />
        )
      })}

      {/* Separator */}
      <div style={{ height: 1, background: 'rgba(0,0,0,0.08)', margin: '2px 4px' }} />

      {LAYER_PILLS.map(({ key, label, color }) => {
        const on = layers?.[key] ?? false
        return (
          <Pill key={key} label={label} color={color} on={on} onClick={() => onLayerToggle(key)} />
        )
      })}
    </div>
  )
}

function Pill({ label, color, on, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        background: on ? `${color}28` : 'rgba(26,58,94,0.7)',
        border: `1.5px solid ${on ? color : 'rgba(255,255,255,0.15)'}`,
        borderRadius: 20,
        color: on ? color : 'rgba(255,255,255,0.45)',
        padding: '5px 13px',
        fontSize: 12,
        fontWeight: 500,
        cursor: 'pointer',
        transition: 'all 0.2s',
        whiteSpace: 'nowrap',
        backdropFilter: 'blur(8px)',
        fontFamily: 'inherit',
        boxShadow: '0 1px 4px rgba(0,0,0,0.2)',
        textAlign: 'left',
      }}
    >
      <span style={{
        display: 'inline-block', width: 8, height: 8, borderRadius: '50%',
        background: on ? color : 'rgba(255,255,255,0.2)',
        marginRight: 7, verticalAlign: 'middle',
      }} />
      {label}
    </button>
  )
}
