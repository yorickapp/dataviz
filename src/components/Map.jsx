import React, { useEffect, useRef, useCallback, useState } from 'react'
import mapboxgl from 'mapbox-gl'
import * as d3 from 'd3'
import { categoryColor } from '../utils/colors.js'
import { ICONS, CATEGORY_ICON, iconTransform, iconPixelSize } from '../utils/icons.js'

const ZOOM_THRESHOLD = 7

const REGION_BOUNDS = {
  'Puget Sound':                         [[-123, 46.8], [-120.5, 48.9]],
  'Oregon Coast':                        [[-124.6, 42], [-123, 46.3]],
  'N Central California Coast':          [[-124.4, 37], [-122.4, 40.5]],
  'N CA - S Oregon':                     [[-124.5, 40.6], [-121, 43]],
  'Middle Columbia River':               [[-121.8, 43.8], [-117.3, 46.8]],
  'Snake River':                         [[-117.5, 42.2], [-111, 46.8]],
  'Willamette River':                    [[-123.7, 43.2], [-121.3, 45.7]],
  'Lower Columbia River':                [[-124.2, 45.5], [-121.5, 46.5]],
  'Upper Columbia River':                [[-121.5, 47], [-116.8, 49]],
  'Central Valley':                      [[-122.5, 35], [-118, 40.3]],
  'S. California - S. Central CA Coast': [[-122.5, 32.5], [-117, 37.2]],
  'Ozette Lake':                         [[-124.8, 48], [-124.4, 48.4]],
}

const DEFAULT_BOUNDS = [[-126, 32], [-110, 50]]

// Short labels for overview bubbles
const DOMAIN_SHORT = {
  'Puget Sound': 'Puget Sound',
  'Oregon Coast': 'Oregon Coast',
  'N Central California Coast': 'N. Central CA',
  'N CA - S Oregon': 'N CA / S OR',
  'Middle Columbia River': 'Mid Columbia',
  'Snake River': 'Snake River',
  'Willamette River': 'Willamette',
  'Lower Columbia River': 'Lower Columbia',
  'Upper Columbia River': 'Upper Columbia',
  'Central Valley': 'Central Valley',
  'S. California - S. Central CA Coast': 'S. California',
  'Ozette Lake': 'Ozette Lake',
  'Unknown': 'Unknown',
}

const TOKEN = import.meta.env.VITE_MAPBOX_TOKEN
if (TOKEN) mapboxgl.accessToken = TOKEN

const LAYERS_TO_REMOVE_PATTERNS = [
  'road', 'transit', 'poi', 'motorway', 'street', 'path', 'tunnel', 'bridge',
  'traffic', 'ferry', 'parking', 'aeroway',
]

function dotRadius(funds) {
  return Math.max(2.25, Math.min(10.5, Math.sqrt((funds || 0) / 50000) * 0.75))
}

function fmtM(n) {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`
  return `$${Math.round(n)}`
}

// Compute bbox centroid for a GeoJSON geometry
function geomCentroid(geometry) {
  const rings = geometry.type === 'Polygon'
    ? [geometry.coordinates[0]]
    : geometry.coordinates.map(p => p[0])
  let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity
  for (const ring of rings) {
    for (const [lng, lat] of ring) {
      if (lng < minLng) minLng = lng; if (lng > maxLng) maxLng = lng
      if (lat < minLat) minLat = lat; if (lat > maxLat) maxLat = lat
    }
  }
  return [(minLng + maxLng) / 2, (minLat + maxLat) / 2]
}

export default function Map({ projects, activeYear, activeCategories, statusFilter, activeRegion, layers, onHover }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const svgRef = useRef(null)
  const zoomRef = useRef(6.5)
  const domainsRef = useRef([])
  const rScaleRef = useRef(null)
  const needsDataUpdateRef = useRef(true)   // full D3 join needed
  const prevInDetailRef = useRef(false)      // detect mode transitions
  const [mapReady, setMapReady] = useState(false)
  const [inDetailMode, setInDetailMode] = useState(false)

  // Load domain centroids once
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}recovery_domains.geojson`)
      .then(r => r.json())
      .then(geo => {
        domainsRef.current = geo.features.map(f => ({
          name: f.properties.name,
          centroid: geomCentroid(f.geometry),
        }))
      })
  }, [])

  // Compute stable sqrt scale from all-time max investment per domain
  useEffect(() => {
    if (!projects.length) return
    const domainTotals = {}
    for (const p of projects) {
      domainTotals[p.recovery_domain] = (domainTotals[p.recovery_domain] || 0) + (p.pcsrf_funds || 0)
    }
    const maxInv = d3.max(Object.values(domainTotals)) || 1
    rScaleRef.current = d3.scaleSqrt().domain([0, maxInv]).range([20, 60]).clamp(true)
  }, [projects])

  // Init map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    if (!TOKEN) return

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/light-v11',
      center: [-122.5, 46.5],
      zoom: 6.5,
    })

    map.on('zoom', () => {
      const z = map.getZoom()
      zoomRef.current = z
      // Only trigger React re-render when crossing the threshold
      setInDetailMode(prev => {
        const next = z >= ZOOM_THRESHOLD
        return prev !== next ? next : prev
      })
    })

    map.on('load', () => {
      const style = map.getStyle()
      style.layers.forEach(layer => {
        const id = layer.id.toLowerCase()
        if (LAYERS_TO_REMOVE_PATTERNS.some(p => id.includes(p))) {
          try { map.removeLayer(layer.id) } catch (_) {}
        }
      })

      map.addLayer({
        id: 'pcsrf-waterway-major', type: 'line', source: 'composite',
        'source-layer': 'waterway',
        filter: ['in', 'class', 'river', 'canal'],
        paint: {
          'line-color': '#4a90d9', 'line-opacity': 0.6,
          'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.0, 8, 1.5, 12, 2.5],
        },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      })

      map.addLayer({
        id: 'pcsrf-waterway-minor', type: 'line', source: 'composite',
        'source-layer': 'waterway',
        filter: ['in', 'class', 'stream', 'stream_intermittent', 'ditch', 'drain'],
        paint: {
          'line-color': '#4a90d9', 'line-opacity': 0.6,
          'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.4, 8, 0.8, 12, 1.4],
        },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      })

      setMapReady(true)
    })

    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right')
    mapRef.current = map

    // SVG overlay — two sublayers: overview (bubbles) and detail (dots)
    const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svgEl.style.cssText = 'position:fixed;top:52px;left:0;right:0;bottom:72px;pointer-events:none;z-index:10;overflow:visible'
    document.body.appendChild(svgEl)

    const svg = d3.select(svgEl)
    svg.append('g').attr('id', 'overview').style('transition', 'opacity 0.3s ease')
    svg.append('g').attr('id', 'detail').style('opacity', 0).style('transition', 'opacity 0.3s ease')
    svgRef.current = svg

    return () => {
      map.remove()
      mapRef.current = null
      if (svgRef.current) { svgEl.remove(); svgRef.current = null }
    }
  }, [])

  // Bear range layer
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return

    const FILL = 'bear-fill', LINE = 'bear-line', LABEL = 'bear-label', SOURCE = 'bear-range'

    if (layers?.bear) {
      map.fitBounds(DEFAULT_BOUNDS, { padding: 32, duration: 600 })
      if (map.getSource(SOURCE)) {
        map.setLayoutProperty(FILL, 'visibility', 'visible')
        map.setLayoutProperty(LINE, 'visibility', 'visible')
        map.setLayoutProperty(LABEL, 'visibility', 'visible')
        return
      }
      fetch(`${import.meta.env.BASE_URL}bear_range.geojson`).then(r => r.json()).then(geojson => {
        if (!map.getSource(SOURCE)) map.addSource(SOURCE, { type: 'geojson', data: geojson })
        if (!map.getLayer(FILL))
          map.addLayer({ id: FILL, type: 'fill', source: SOURCE,
            paint: { 'fill-color': '#c47d3e', 'fill-opacity': 0.12 } })
        if (!map.getLayer(LINE))
          map.addLayer({ id: LINE, type: 'line', source: SOURCE,
            paint: { 'line-color': '#c47d3e', 'line-opacity': 0.25, 'line-width': 1 } })
        if (!map.getLayer(LABEL)) {
          map.addSource('bear-labels', { type: 'geojson', data: {
            type: 'FeatureCollection', features: [
              { type: 'Feature', geometry: { type: 'Point', coordinates: [-123.8, 47.5] },
                properties: { label: 'Black Bear Range' } },
              { type: 'Feature', geometry: { type: 'Point', coordinates: [-123.5, 44.0] },
                properties: { label: 'Black Bear Range' } },
            ]
          }})
          map.addLayer({ id: LABEL, type: 'symbol', source: 'bear-labels',
            layout: {
              'text-field': ['get', 'label'], 'text-size': 11,
              'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'],
              'text-letter-spacing': 0.1,
            },
            paint: { 'text-color': '#a0632a', 'text-opacity': 0.75 }
          })
        }
      })
    } else {
      if (map.getLayer(FILL)) map.setLayoutProperty(FILL, 'visibility', 'none')
      if (map.getLayer(LINE)) map.setLayoutProperty(LINE, 'visibility', 'none')
      if (map.getLayer(LABEL)) map.setLayoutProperty(LABEL, 'visibility', 'none')
      map.fitBounds(DEFAULT_BOUNDS, { padding: 32, duration: 900 })
    }
  }, [layers?.bear, mapReady])

  // Zoom to selected region
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return
    const bounds = activeRegion === 'All Regions' ? DEFAULT_BOUNDS : REGION_BOUNDS[activeRegion]
    if (bounds) map.fitBounds(bounds, { padding: 48, duration: 900 })
  }, [activeRegion, mapReady])

  const projectPoint = useCallback((lngLat) => {
    if (!mapRef.current) return [0, 0]
    const p = mapRef.current.project(lngLat)
    return [p.x, p.y]
  }, [])

  // Main render effect
  useEffect(() => {
    const map = mapRef.current
    const svg = svgRef.current
    if (!map || !svg || projects.length === 0) return

    // Any prop change → signal a full data join on the next frame
    needsDataUpdateRef.current = true

    const overviewG = svg.select('#overview')
    const detailG = svg.select('#detail')

    // ── Filters ───────────────────────────────────────────────────────────────
    function matchesStatusFilter(p) {
      if (statusFilter === 'all') return true
      const endYear = p.end_date ? parseInt(p.end_date.slice(0, 4)) : null
      if (statusFilter === 'completed') return endYear && endYear <= activeYear
      if (statusFilter === 'active') return !endYear || endYear > activeYear
      return true
    }

    function visibleProjects() {
      return projects.filter(p =>
        p.year <= activeYear &&
        matchesStatusFilter(p) &&
        (activeRegion === 'All Regions' || p.recovery_domain === activeRegion)
      )
    }

    // ── Domain stats for overview bubbles ─────────────────────────────────────
    function computeDomainStats() {
      const statMap = {}
      for (const p of visibleProjects()) {
        const d = p.recovery_domain
        if (!statMap[d]) statMap[d] = { investment: 0, categoryCounts: {} }
        statMap[d].investment += p.pcsrf_funds || 0
        const cat = p.category
        if (activeCategories.has(cat))
          statMap[d].categoryCounts[cat] = (statMap[d].categoryCounts[cat] || 0) + 1
      }
      return domainsRef.current
        .map(domain => {
          const s = statMap[domain.name]
          if (!s || s.investment === 0) return null
          const dominantCat = Object.entries(s.categoryCounts)
            .sort((a, b) => b[1] - a[1])[0]?.[0] || null
          return { ...domain, investment: s.investment, dominantCat }
        })
        .filter(Boolean)
    }

    // ── Overview: one bubble per domain ───────────────────────────────────────
    function renderOverview(animateSize) {
      const rScale = rScaleRef.current
      if (!rScale) return

      const domainStats = computeDomainStats()
      const bubbles = overviewG.selectAll('g.bubble').data(domainStats, d => d.name)

      // Enter
      const entered = bubbles.enter()
        .append('g').attr('class', 'bubble')
        .style('pointer-events', 'visiblePainted')
        .style('cursor', 'pointer')
        .attr('opacity', 0)
        .on('click', (event, d) => {
          map.flyTo({ center: d.centroid, zoom: 8, duration: 800 })
        })
        .on('mousemove', (event, d) => {
          // show a minimal label on hover — reuse the project tooltip with synthetic data
          // (handled below via title)
        })

      entered.append('circle')
        .attr('cx', 0).attr('cy', 0)
        .attr('fill', d => d.dominantCat ? categoryColor(d.dominantCat) : '#8a9bb0')
        .attr('fill-opacity', 0.22)
        .attr('stroke', d => d.dominantCat ? categoryColor(d.dominantCat) : '#8a9bb0')
        .attr('stroke-width', 1.5)
        .attr('stroke-opacity', 0.55)

      // Domain name label
      entered.append('text')
        .attr('class', 'bubble-name')
        .attr('text-anchor', 'middle')
        .attr('dy', '0.35em')
        .style('font-size', '11px')
        .style('font-weight', '600')
        .style('font-family', 'system-ui, sans-serif')
        .style('fill', '#1a3a5e')
        .style('pointer-events', 'none')

      // Investment label below bubble
      entered.append('text')
        .attr('class', 'bubble-inv')
        .attr('text-anchor', 'middle')
        .style('font-size', '10px')
        .style('font-weight', '500')
        .style('font-family', 'system-ui, sans-serif')
        .style('fill', '#1a3a5e')
        .style('fill-opacity', '0.7')
        .style('pointer-events', 'none')

      entered.transition().duration(300).attr('opacity', 0.9)

      // Merge enter + update
      const all = entered.merge(bubbles)

      // Position all bubbles at projected centroid
      all.each(function(d) {
        const [cx, cy] = projectPoint(d.centroid)
        d3.select(this).attr('transform', `translate(${cx},${cy})`)
      })

      // Radius — animate on year change, instant on pan/zoom
      const circle = all.select('circle')
      if (animateSize) {
        circle.transition().duration(400).attr('r', d => rScale(d.investment))
      } else {
        circle.attr('r', d => rScale(d.investment))
      }

      // Update fill color (dominant category may change with year)
      all.select('circle')
        .attr('fill', d => d.dominantCat ? categoryColor(d.dominantCat) : '#8a9bb0')
        .attr('stroke', d => d.dominantCat ? categoryColor(d.dominantCat) : '#8a9bb0')

      // Labels: name inside bubble, investment below
      all.select('text.bubble-name')
        .text(d => DOMAIN_SHORT[d.name] || d.name)

      all.select('text.bubble-inv')
        .attr('dy', d => `${rScale(d.investment) + 14}px`)
        .text(d => fmtM(d.investment))

      bubbles.exit().transition().duration(300).attr('opacity', 0).remove()
    }

    // ── Detail: individual project icons/dots ─────────────────────────────────
    function renderDetail() {
      const allVisible = visibleProjects()
      const zoom = zoomRef.current

      const dots = detailG.selectAll('g.dot').data(allVisible, d => d.id)

      const entered = dots.enter()
        .append('g').attr('class', 'dot')
        .attr('opacity', 0)
        .style('pointer-events', 'visiblePainted')
        .style('cursor', 'pointer')
        .on('mousemove', (event, d) => {
          if (!activeCategories.has(d.category)) return
          onHover(d, event.clientX, event.clientY)
        })
        .on('mouseleave', () => onHover(null, 0, 0))

      entered.each(function(d) {
        const g = d3.select(this)
        const iconCfg = CATEGORY_ICON[d.category]
        const color = categoryColor(d.category)
        if (iconCfg) {
          const icon = ICONS[iconCfg.key]
          g.append('path')
            .attr('d', icon.path)
            .attr('fill', color)
            .attr('fill-rule', icon.fillRule)
            .attr('stroke', 'none')
        } else {
          g.append('circle')
            .attr('r', dotRadius(d.pcsrf_funds))
            .attr('fill', color).attr('stroke', color).attr('stroke-width', 0.5)
        }
      })

      entered.filter(d => d.year === activeYear)
        .transition().duration(400).attr('opacity', 0.82)
        .on('end', function(d) {
          const iconCfg = CATEGORY_ICON[d.category]
          if (!iconCfg) {
            d3.select(this).select('circle')
              .transition().duration(200).attr('r', dotRadius(d.pcsrf_funds) * 1.6)
              .transition().duration(200).attr('r', dotRadius(d.pcsrf_funds))
          } else {
            const [cx, cy] = projectPoint([d.lng, d.lat])
            d3.select(this)
              .transition().duration(200)
              .attr('transform', iconTransform(cx, cy, iconCfg.key, zoom + 0.4, iconCfg.flipX))
              .transition().duration(200)
              .attr('transform', iconTransform(cx, cy, iconCfg.key, zoom, iconCfg.flipX))
          }
        })

      entered.filter(d => d.year !== activeYear)
        .attr('opacity', d => activeCategories.has(d.category) ? 0.82 : 0)

      // Update all positions + opacity
      detailG.selectAll('g.dot').each(function(d) {
        const [cx, cy] = projectPoint([d.lng, d.lat])
        const iconCfg = CATEGORY_ICON[d.category]
        d3.select(this)
          .attr('opacity', activeCategories.has(d.category) ? 0.82 : 0)
          .attr('transform', iconCfg
            ? iconTransform(cx, cy, iconCfg.key, zoom, iconCfg.flipX)
            : `translate(${cx},${cy})`)
      })

      dots.exit().remove()
    }

    // ── Main loop ─────────────────────────────────────────────────────────────
    // Two paths:
    //  • Full update  — runs when data/filters change (D3 join, enter/exit)
    //  • Fast path    — runs every pan/zoom frame (position-only, no join)
    let pendingYearTransition = true

    function renderAll() {
      const zoom = zoomRef.current
      const inDetail = zoom >= ZOOM_THRESHOLD
      const modeChanged = inDetail !== prevInDetailRef.current
      prevInDetailRef.current = inDetail

      // Mode transition forces a full data update on the new layer
      if (modeChanged) needsDataUpdateRef.current = true

      // Layer visibility (CSS transition handles the fade)
      overviewG.style('opacity', inDetail ? 0 : 1).style('pointer-events', inDetail ? 'none' : null)
      detailG.style('opacity', inDetail ? 1 : 0).style('pointer-events', inDetail ? null : 'none')

      if (needsDataUpdateRef.current) {
        // ── Full update: data join, enter/exit, colors ──────────────────────
        needsDataUpdateRef.current = false
        if (inDetail) {
          renderDetail()
        } else {
          renderOverview(pendingYearTransition)
          pendingYearTransition = false
        }
      } else {
        // ── Fast path: positions only, no D3 join ───────────────────────────
        if (inDetail) {
          detailG.selectAll('g.dot').each(function(d) {
            const [cx, cy] = projectPoint([d.lng, d.lat])
            const iconCfg = CATEGORY_ICON[d.category]
            d3.select(this).attr('transform', iconCfg
              ? iconTransform(cx, cy, iconCfg.key, zoom, iconCfg.flipX)
              : `translate(${cx},${cy})`)
          })
        } else {
          overviewG.selectAll('g.bubble').each(function(d) {
            const [cx, cy] = projectPoint(d.centroid)
            d3.select(this).attr('transform', `translate(${cx},${cy})`)
          })
        }
      }
    }

    const onRender = () => renderAll()
    renderAll()
    map.on('render', onRender)
    return () => map.off('render', onRender)
  }, [projects, activeYear, activeCategories, statusFilter, activeRegion, projectPoint, onHover, mapReady])

  if (!TOKEN) return (
    <div style={{
      position: 'fixed', top: 52, left: 0, right: 0, bottom: 72,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexDirection: 'column', gap: 12, color: 'rgba(255,255,255,0.5)', fontSize: 14,
    }}>
      <div>Map requires a Mapbox token.</div>
      <div style={{ fontSize: 12, opacity: 0.6 }}>
        Add <code style={{ background: '#2a3a50', padding: '2px 6px', borderRadius: 3 }}>VITE_MAPBOX_TOKEN=pk.your_token</code> to a <code style={{ background: '#2a3a50', padding: '2px 6px', borderRadius: 3 }}>.env</code> file and restart the dev server.
      </div>
    </div>
  )

  return (
    <>
      <div ref={containerRef} style={{ position: 'fixed', top: 52, left: 0, right: 0, bottom: 72 }} />
      {/* Zoom controls */}
      <div style={{
        position: 'fixed', bottom: 90, right: 16, zIndex: 200,
        display: 'flex', flexDirection: 'column', gap: 4,
      }}>
        {[{ label: '+', fn: () => mapRef.current?.zoomIn() },
          { label: '−', fn: () => mapRef.current?.zoomOut() }
        ].map(({ label, fn }) => (
          <button key={label} onClick={fn} style={{
            width: 36, height: 36,
            background: 'rgba(26,58,94,0.88)',
            border: '1.5px solid rgba(126,184,224,0.3)',
            borderRadius: 8,
            color: '#7eb8e0', fontSize: 18, fontWeight: 300,
            cursor: 'pointer', fontFamily: 'inherit',
            backdropFilter: 'blur(8px)',
            boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            lineHeight: 1,
          }}>{label}</button>
        ))}
      </div>

      {inDetailMode && (
        <button
          onClick={() => mapRef.current?.fitBounds(DEFAULT_BOUNDS, { padding: 48, duration: 700 })}
          style={{
            position: 'fixed', top: 62, left: 16, zIndex: 200,
            background: 'rgba(26,58,94,0.88)',
            border: '1.5px solid rgba(126,184,224,0.35)',
            borderRadius: 20, padding: '6px 14px',
            color: '#7eb8e0', fontSize: 12, fontWeight: 600,
            cursor: 'pointer', fontFamily: 'inherit',
            backdropFilter: 'blur(8px)',
            boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
            display: 'flex', alignItems: 'center', gap: 6,
          }}
        >
          ← Overview
        </button>
      )}
    </>
  )
}
