import { useEffect, useRef, useState } from 'react'
import mapboxgl from 'mapbox-gl'

export function useMapbox(containerRef) {
  const mapRef = useRef(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: [-119.5, 45.5],
      zoom: 5.5,
    })

    map.on('load', () => {
      // Remove roads, POIs, transit layers
      const layersToRemove = map.getStyle().layers
        .filter(l => {
          const id = l.id
          return (
            id.includes('road') ||
            id.includes('transit') ||
            id.includes('poi') ||
            id.includes('label') && !id.includes('state') && !id.includes('country') ||
            id.includes('motorway') ||
            id.includes('street') ||
            id.includes('path') ||
            id.includes('tunnel') ||
            id.includes('bridge')
          )
        })
        .map(l => l.id)

      layersToRemove.forEach(id => {
        try { map.removeLayer(id) } catch (_) {}
      })

      setReady(true)
    })

    mapRef.current = map
    return () => { map.remove(); mapRef.current = null }
  }, [containerRef])

  return { map: mapRef.current, ready }
}
