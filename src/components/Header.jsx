import React from 'react'

export default function Header({ projects, activeYear }) {
  const visible = projects.filter(p => p.year <= activeYear)
  const totalProjects = visible.length
  const totalFunds = visible.reduce((s, p) => s + (p.pcsrf_funds || 0), 0)

  function fmt(n) {
    if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`
    if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`
    if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`
    return `$${n}`
  }

  return (
    <header style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 200,
      height: 52,
      background: '#1a3a5e',
      borderBottom: '3px solid #2b6896',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 20px',
      boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{
          fontSize: 10, letterSpacing: '0.18em', color: '#7eb8e0',
          textTransform: 'uppercase', fontWeight: 700,
        }}>NOAA Fisheries</span>
        <span style={{ color: '#2b6896', fontSize: 16 }}>|</span>
        <span style={{
          fontSize: 13, fontWeight: 600, letterSpacing: '0.06em',
          color: '#ffffff', textTransform: 'uppercase',
        }}>
          Pacific Coastal Salmon Recovery Fund
        </span>
        <span style={{ color: '#2b6896', fontSize: 14 }}>|</span>
        <span style={{ fontSize: 12, color: '#7eb8e0', letterSpacing: '0.02em' }}>
          Mapped by Steve Libbey · Data from 2000–2025
        </span>
      </div>
      <div style={{ display: 'flex', gap: 28, alignItems: 'center' }}>
        <Stat label="Projects" value={totalProjects.toLocaleString()} />
        <Stat label="Total Invested" value={fmt(totalFunds)} />
      </div>
    </header>
  )
}

function Stat({ label, value }) {
  return (
    <div style={{ textAlign: 'right' }}>
      <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1, color: '#ffffff' }}>{value}</div>
      <div style={{
        fontSize: 10, color: '#7eb8e0',
        textTransform: 'uppercase', letterSpacing: '0.1em', marginTop: 2,
      }}>{label}</div>
    </div>
  )
}
