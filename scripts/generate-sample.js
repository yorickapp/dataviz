#!/usr/bin/env node
/**
 * Generates sample projects.json for development without real xlsx files.
 * Run: node scripts/generate-sample.js
 */
import { writeFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))

const CENTROIDS = {
  'Puget Sound':                       [47.6,  -122.3],
  'Oregon Coast':                      [44.5,  -124.0],
  'N Central California Coast':        [39.5,  -123.5],
  'N CA - S Oregon':                   [42.0,  -123.8],
  'Middle Columbia River':             [45.8,  -120.5],
  'Snake River':                       [45.2,  -116.8],
  'Willamette River':                  [44.5,  -123.0],
  'Lower Columbia River':              [46.2,  -123.5],
  'Upper Columbia River':              [48.2,  -119.5],
  'Central Valley':                    [38.5,  -121.5],
  'S California - S Central CA Coast': [34.5,  -120.0],
  'Ozette Lake':                       [48.1,  -124.6],
}

const CATEGORIES = [
  'Habitat Restoration',
  'Planning & Assessment',
  'Research & Monitoring',
  'Hatcheries & Harvest',
  'Program Administration',
]

const DOMAINS = Object.keys(CENTROIDS)

function hashInt(str) {
  let h = 0
  for (let i = 0; i < str.length; i++) h = Math.imul(31, h) + str.charCodeAt(i) | 0
  return h >>> 0
}
function jitter(id) {
  const s = String(id)
  return {
    lat: ((hashInt(s) / 0xffffffff) - 0.5) * 1.6,
    lng: ((hashInt(s + '_lng') / 0xffffffff) - 0.5) * 1.6,
  }
}

const projects = []
let id = 1
for (let year = 2000; year <= 2025; year++) {
  const count = 8 + Math.floor(hashInt(String(year)) % 12)
  for (let i = 0; i < count; i++) {
    const domainIdx = hashInt(`${year}_${i}`) % DOMAINS.length
    const domain = DOMAINS[domainIdx]
    const [baseLat, baseLng] = CENTROIDS[domain]
    const j = jitter(id)
    const category = CATEGORIES[hashInt(`cat_${id}`) % CATEGORIES.length]
    const funds = 50000 + (hashInt(`funds_${id}`) % 2000000)
    projects.push({
      id: String(id),
      name: `${domain} Salmon Recovery Project ${id}`,
      category,
      recovery_domain: domain,
      year,
      start_date: `${year}-01-01`,
      end_date: `${year + 2}-12-31`,
      pcsrf_funds: funds,
      grantee: `Grantee Organization ${(id % 30) + 1}`,
      description: `This project focuses on ${category.toLowerCase()} activities in the ${domain} watershed to improve salmon habitat and support recovery of listed salmon populations.`,
      lat: baseLat + j.lat,
      lng: baseLng + j.lng,
    })
    id++
  }
}

const out = join(__dirname, '..', 'public', 'projects.json')
writeFileSync(out, JSON.stringify(projects, null, 2))
console.log(`Wrote ${projects.length} sample projects to public/projects.json`)
