import React from 'react'
import { categoryColor } from '../utils/colors.js'

function fmt(n) {
  if (!n) return '—'
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`
  return `$${n}`
}

export default function ProjectTooltip({ project, x, y }) {
  if (!project) return null

  const color = categoryColor(project.category)
  const desc = project.description ? project.description.slice(0, 200) : ''

  const left = Math.min(x + 12, window.innerWidth - 320)
  const top = Math.min(y - 10, window.innerHeight - 220)

  return (
    <div style={{
      position: 'fixed', left, top, zIndex: 200,
      background: '#ffffff',
      border: `1px solid rgba(0,0,0,0.1)`,
      borderRadius: 8,
      padding: '12px 14px',
      width: 300,
      pointerEvents: 'none',
      boxShadow: '0 4px 20px rgba(0,0,0,0.12)',
    }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4, lineHeight: 1.3, color: '#1a2333' }}>
        {project.name}
      </div>
      <div style={{ fontSize: 11, color, marginBottom: 8, fontWeight: 500 }}>{project.category}</div>
      <div style={{ fontSize: 11, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3px 0', marginBottom: 8 }}>
        <span style={{ color: '#8a9bb0' }}>Grantee</span><span style={{ color: '#1a2333' }}>{project.grantee || '—'}</span>
        <span style={{ color: '#8a9bb0' }}>Funding</span><span style={{ color: '#1a2333' }}>{fmt(project.pcsrf_funds)}</span>
        <span style={{ color: '#8a9bb0' }}>Status</span>
        <span style={{
          color: project.status === 'Completed' ? '#4a9e6b' : project.status === 'Terminated' ? '#c0392b' : '#8a9bb0',
          fontWeight: 500,
        }}>{project.status || '—'}</span>
        <span style={{ color: '#8a9bb0' }}>Period</span>
        <span style={{ color: '#1a2333' }}>{project.start_date || project.year} – {project.end_date || '—'}</span>
      </div>
      {desc && (
        <div style={{ fontSize: 11, color: '#5a6a7a', lineHeight: 1.5 }}>
          {desc}{project.description?.length > 200 ? '…' : ''}
        </div>
      )}
    </div>
  )
}
