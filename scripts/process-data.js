#!/usr/bin/env node
/**
 * Reads xlsx files from data/raw/, fixes the truncated !ref bug in PCSRF exports,
 * merges all category files, assigns lat/lng by placing each project at a random
 * point inside its recovery domain polygon (polygon-based, not centroid+jitter).
 * Outputs public/projects.json.
 *
 * Usage: node scripts/process-data.js
 */

import { readFileSync, readdirSync, writeFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import XLSX from 'xlsx'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const RAW_DIR = join(ROOT, 'data', 'raw')
const OUT_FILE = join(ROOT, 'public', 'projects.json')
const DOMAINS_FILE = join(ROOT, 'public', 'recovery_domains.geojson')

// ── Deterministic PRNG seeded from project id ──────────────────────────────

function mix32(n) {
  let h = n >>> 0
  h = (h ^ (h >>> 16)) >>> 0
  h = Math.imul(h, 0x85ebca6b) >>> 0
  h = (h ^ (h >>> 13)) >>> 0
  h = Math.imul(h, 0xc2b2ae35) >>> 0
  h = (h ^ (h >>> 16)) >>> 0
  return h
}

// Returns a stateful pseudo-random number generator seeded from id.
// Calling next() each time advances the state → unique value per call.
function makeRng(id) {
  let state = 0
  const s = String(id)
  for (let i = 0; i < s.length; i++) {
    state = Math.imul(state ^ s.charCodeAt(i), 0x9e3779b9) >>> 0
  }
  state = mix32(state)
  return {
    next() {
      state = mix32(state ^ (state >>> 7) ^ 0x12345678)
      return state / 0xffffffff  // [0, 1)
    }
  }
}

// ── Point-in-polygon (ray casting) ─────────────────────────────────────────

function pointInPolygon(lng, lat, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1]
    const xj = ring[j][0], yj = ring[j][1]
    const intersect = ((yi > lat) !== (yj > lat)) &&
      (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi)
    if (intersect) inside = !inside
  }
  return inside
}

function pointInGeometry(lng, lat, geometry) {
  if (geometry.type === 'Polygon') {
    return pointInPolygon(lng, lat, geometry.coordinates[0])
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.some(poly => pointInPolygon(lng, lat, poly[0]))
  }
  return false
}

// ── Load domain polygons ────────────────────────────────────────────────────

const geojson = JSON.parse(readFileSync(DOMAINS_FILE, 'utf8'))

// Build lookup: normalised name → { geometry, bbox }
function bbox(geometry) {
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
  return { minLng, maxLng, minLat, maxLat }
}

const DOMAIN_POLYGONS = {}
for (const f of geojson.features) {
  DOMAIN_POLYGONS[f.properties.name.toLowerCase()] = {
    geometry: f.geometry,
    box: bbox(f.geometry),
    centroid: [
      (bbox(f.geometry).minLat + bbox(f.geometry).maxLat) / 2,
      (bbox(f.geometry).minLng + bbox(f.geometry).maxLng) / 2,
    ],
  }
}

// Fallback centroid if no polygon matched
const DEFAULT_CENTROID = [45.5, -119.5]

// Find the polygon for a domain name string (handles fuzzy matching + semicolons)
function findDomainPolygon(domainStr) {
  if (!domainStr) return null
  const parts = String(domainStr).split(/[;,]/).map(s => s.trim())
  for (const part of parts) {
    const lower = part.toLowerCase()
    if (DOMAIN_POLYGONS[lower]) return DOMAIN_POLYGONS[lower]
    // Fuzzy: find best key overlap
    for (const [key, val] of Object.entries(DOMAIN_POLYGONS)) {
      if (lower.includes(key) || key.includes(lower)) return val
      // Handle punctuation differences e.g. "S. California" vs "S. California"
      const stripped = lower.replace(/[.\s]+/g, ' ').trim()
      const kstripped = key.replace(/[.\s]+/g, ' ').trim()
      if (stripped.includes(kstripped) || kstripped.includes(stripped)) return val
    }
  }
  return null
}

// Place a project at a deterministic random point inside its domain polygon.
// Uses rejection sampling: generate random bbox point, test PIP, repeat.
function resolveLatLng(domainStr, id) {
  const domain = findDomainPolygon(domainStr)
  if (!domain) return [DEFAULT_CENTROID[0], DEFAULT_CENTROID[1]]

  const { geometry, box } = domain
  const rng = makeRng(id)
  const lngRange = box.maxLng - box.minLng
  const latRange = box.maxLat - box.minLat

  // Try up to 200 samples; bbox fill rate is typically >30% so this always converges
  for (let i = 0; i < 200; i++) {
    const lng = box.minLng + rng.next() * lngRange
    const lat = box.minLat + rng.next() * latRange
    if (pointInGeometry(lng, lat, geometry)) return [lat, lng]
  }

  // Fallback: polygon centroid
  return [domain.centroid[0], domain.centroid[1]]
}

// The PCSRF xlsx exports have a bug: !ref is truncated to ~10 rows even though
// thousands of rows exist in the XML. Fix by scanning all cell keys for true max row.
// Note: must use a loop (not Math.max spread) to avoid stack overflow on large key arrays.
function fixSheetRef(ws) {
  let maxRow = 0
  for (const key of Object.keys(ws)) {
    if (key.startsWith('!')) continue
    const m = key.match(/(\d+)$/)
    if (m) { const n = parseInt(m[1]); if (n > maxRow) maxRow = n }
  }
  if (maxRow > 0) {
    const colPart = (ws['!ref'] || 'A1:W9').split(':')[1].replace(/\d+$/, '')
    ws['!ref'] = `A1:${colPart}${maxRow}`
  }
  return ws
}

const CATEGORY_MAP = {
  'salmonid habitat restoration and acquisition': 'Habitat Restoration',
  'habitat restoration': 'Habitat Restoration',
  'salmonid restoration planning and assessments': 'Planning & Assessment',
  'planning': 'Planning & Assessment',
  'salmonid research, monitoring, and evaluation': 'Research & Monitoring',
  'salmonid research, monitoring, and evaluation (rm&e)': 'Research & Monitoring',
  'research': 'Research & Monitoring',
  'salmonid hatcheries and harvest management': 'Hatcheries & Harvest',
  'hatcheries': 'Hatcheries & Harvest',
  'program administration': 'Program Administration',
}

function normalizeCategory(raw) {
  if (!raw) return 'Program Administration'
  const lower = String(raw).toLowerCase().trim()
  if (CATEGORY_MAP[lower]) return CATEGORY_MAP[lower]
  for (const [key, val] of Object.entries(CATEGORY_MAP)) {
    if (lower.includes(key) || key.includes(lower)) return val
  }
  return String(raw)
}


function parseFunds(val) {
  if (!val) return 0
  const n = parseFloat(String(val).replace(/[$,]/g, ''))
  return isNaN(n) ? 0 : n
}

function parseYear(val) {
  if (!val) return null
  if (typeof val === 'number' && val > 1900 && val < 2100) return val
  const s = String(val)
  const m = s.match(/(\d{4})/)
  return m ? parseInt(m[1]) : null
}

function parseDateStr(val) {
  if (!val) return null
  if (typeof val === 'string' && val.includes('T')) return val.slice(0, 10)
  if (typeof val === 'number') {
    try {
      const d = XLSX.SSF.parse_date_code(val)
      if (d) return `${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`
    } catch (_) {}
  }
  return String(val).slice(0, 10)
}

// Only process category-specific files (skip the year-filtered "2000" file which duplicates data)
const allFiles = readdirSync(RAW_DIR).filter(f => /\.xlsx$/i.test(f))
const files = allFiles.filter(f => !f.includes('-2000-'))

if (files.length === 0) {
  console.error(`No category xlsx files found in ${RAW_DIR}`)
  process.exit(1)
}

console.log(`Processing ${files.length} category file(s)...\n`)

let all = []
let idsSeen = new Set()

for (const file of files) {
  const path = join(RAW_DIR, file)
  const wb = XLSX.readFile(path)
  const ws = wb.Sheets['All Projects']

  if (!ws) {
    console.warn(`  ${file}: no "All Projects" sheet, skipping`)
    continue
  }

  fixSheetRef(ws)

  // Row 1: title, Row 2: blank, Row 3: column headers (index 2), Row 4+: data
  // Use range:2 so xlsx.js treats row 3 as the header row
  const rawRows = XLSX.utils.sheet_to_json(ws, { range: 2, defval: null })

  // Filter out rows that are notes/empty (no Project ID or it's a string starting with "Note")
  const rows = rawRows.filter(r => {
    const pid = r['Project ID']
    if (!pid) return false
    if (typeof pid === 'string' && pid.toLowerCase().startsWith('note')) return false
    return true
  })

  console.log(`  ${file.replace('PCSRF_Projects_Metrics-', '').replace('-05-30-2026.xlsx', '')}: ${rows.length} projects`)

  for (const row of rows) {
    const id = String(row['Project ID'] ?? '')
    if (!id || idsSeen.has(id)) continue
    idsSeen.add(id)

    const category = normalizeCategory(row['Category'])
    const recoveryDomain = row['Recovery Domains'] ?? row['Recovery Domain'] ?? null
    const year = parseYear(row['Year']) ?? parseYear(row['Start Date']) ?? 2000
    const [lat, lng] = resolveLatLng(recoveryDomain, id)

    all.push({
      id,
      name: String(row['Project Name'] ?? 'Unnamed Project'),
      category,
      recovery_domain: recoveryDomain ? String(recoveryDomain).split(/[;,]/)[0].trim() : 'Unknown',
      year,
      start_date: parseDateStr(row['Start Date']),
      end_date: parseDateStr(row['End Date']),
      pcsrf_funds: parseFunds(row['PCSRF Funds']),
      grantee: row['Grantee'] ? String(row['Grantee']) : null,
      description: row['Description'] ? String(row['Description']) : null,
      lat,
      lng,
    })
  }
}

writeFileSync(OUT_FILE, JSON.stringify(all, null, 2))

console.log(`\nWrote ${all.length} projects to public/projects.json`)

const byCategory = {}
const byYear = {}
for (const p of all) {
  byCategory[p.category] = (byCategory[p.category] || 0) + 1
  byYear[p.year] = (byYear[p.year] || 0) + 1
}

console.log('\nBy category:')
Object.entries(byCategory).sort((a,b) => b[1]-a[1]).forEach(([k,v]) => console.log(`  ${k}: ${v}`))

const years = Object.keys(byYear).map(Number).sort((a,b) => a-b)
console.log(`\nYear range: ${years[0]} – ${years[years.length-1]}`)
console.log('Top years:', Object.entries(byYear).sort((a,b) => b[1]-a[1]).slice(0,5).map(([y,c]) => `${y}:${c}`).join(', '))
