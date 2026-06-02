import React, { useState, useCallback } from 'react'
import { CATEGORIES } from './utils/colors.js'
import { useProjects } from './hooks/useProjects.js'
import Header from './components/Header.jsx'
import Map from './components/Map.jsx'
import CategoryToggles from './components/CategoryToggles.jsx'
import TimelineSlider from './components/TimelineSlider.jsx'
import ProjectTooltip from './components/ProjectTooltip.jsx'
import StatusToggle from './components/StatusToggle.jsx'
import RegionFilter from './components/RegionFilter.jsx'
import OrcaPanel from './components/OrcaPanel.jsx'

export default function App() {
  const { projects, loading, error } = useProjects()
  const [year, setYear] = useState(2000)
  const [playing, setPlaying] = useState(false)
  const [activeCategories, setActiveCategories] = useState(new Set(CATEGORIES))
  const [tooltip, setTooltip] = useState({ project: null, x: 0, y: 0 })
  const [statusFilter, setStatusFilter] = useState('all')
  const [activeRegion, setActiveRegion] = useState('All Regions')
  const [layers, setLayers] = useState({ orca: false, bear: false })

  function toggleLayer(key) {
    setLayers(prev => ({ ...prev, [key]: !prev[key] }))
  }

  function toggleCategory(cat) {
    setActiveCategories(prev => {
      const next = new Set(prev)
      next.has(cat) ? next.delete(cat) : next.add(cat)
      return next
    })
  }

  const hideTimerRef = React.useRef(null)
  const handleHover = useCallback((project, x, y) => {
    if (project) {
      clearTimeout(hideTimerRef.current)
      setTooltip({ project, x, y })
    } else {
      hideTimerRef.current = setTimeout(() => setTooltip({ project: null, x: 0, y: 0 }), 180)
    }
  }, [])

  if (error) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: '#f87', fontSize: 14 }}>
      Error loading data: {error}. Run <code style={{ background: '#333', padding: '2px 6px', borderRadius: 3 }}>npm run process-data</code> first.
    </div>
  )

  return (
    <>
      <Header projects={projects} activeYear={year} />
      <Map
        projects={projects}
        activeYear={year}
        activeCategories={activeCategories}
        statusFilter={statusFilter}
        activeRegion={activeRegion}
        layers={layers}
        onHover={handleHover}
      />
      <CategoryToggles
        active={activeCategories}
        onToggle={toggleCategory}
        layers={layers}
        onLayerToggle={toggleLayer}
      />
      <StatusToggle value={statusFilter} onChange={setStatusFilter} />
      <RegionFilter value={activeRegion} onChange={setActiveRegion} />
      <TimelineSlider
        year={year}
        setYear={setYear}
        playing={playing}
        setPlaying={setPlaying}
      />
      <ProjectTooltip project={tooltip.project} x={tooltip.x} y={tooltip.y} />
      {layers.orca && <OrcaPanel year={year} />}
      {layers.orca && layers.bear && (
        <div style={{
          position: 'fixed', bottom: 80, left: '50%', transform: 'translateX(-50%)',
          zIndex: 100, background: 'rgba(26,58,94,0.92)',
          border: '1px solid rgba(126,184,224,0.25)', borderRadius: 20,
          padding: '5px 16px', fontSize: 11, color: 'rgba(200,220,240,0.9)',
          pointerEvents: 'none', whiteSpace: 'nowrap',
          boxShadow: '0 2px 10px rgba(0,0,0,0.3)',
        }}>
          Salmon feed both. Federal investment in habitat restoration supports the entire food web.
        </div>
      )}
      {loading && (
        <div style={{
          position: 'fixed', bottom: 80, right: 20, zIndex: 200,
          background: 'rgba(255,255,255,0.95)', border: '1px solid rgba(0,0,0,0.1)',
          borderRadius: 6, padding: '8px 14px', fontSize: 12, color: '#5a6a7a',
        }}>
          Loading project data…
        </div>
      )}
    </>
  )
}
