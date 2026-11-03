// Builds the map zones from public data, and the matching region list for the backend.
//
//   node scripts/build-zones.mjs --backend <path to the backend repo>
//
// Inputs (downloaded once into .cache/zones):
//   - Natural Earth 10m admin-0 (countries) and admin-1 (first-level regions), public domain
//   - GeoNames admin1CodesASCII: the backend's region list is exactly this file, and Natural Earth tags
//     many of its regions with the same codes
//   - GeoNames cities15000: every city with its region code and position, used to link regions whose names differ
// Outputs:
//   - public/zones/countries.json        one polygon per country
//   - public/zones/regions/<CC>.json     the regions of one country (loaded when you zoom into it)
//   - <backend>/src/main/resources/seed/regions.json   the backend's regions, each tagged with its polygon's `code`
//
// The same script always gives the same result: it starts from the GeoNames list, never from its own output.
//
// What counts as a region differs between datasets (Natural Earth has 110 Italian provinces, GeoNames and
// Nominatim have 20 regions). For every country the script tries three ways of cutting Natural Earth:
//   A. its own admin-1 polygons, B. grouped by its `region` field, C. grouped by its `geonunit` field
// and keeps the one that matches the backend's regions best. A country where none matches well gets no region
// polygons (it stays one zone), because drawing a different level than the one users are placed in would be
// worse than drawing nothing.
//
// Inside a country, a polygon is linked to a backend region by (1) GeoNames code, (2) exact name,
// (3) name without words like "Province", (4) one name containing the other, (5) position: the region whose
// cities fall inside the polygon. A polygon with no region
// becomes a new region in the backend list; backend regions with no polygon stay, without a code.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import mapshaper from 'mapshaper'
// Node runs the same TypeScript the app uses, so the zoom boxes are computed by tested code.
import { focusBox, ringArea } from '../src/zones/geo.ts'

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1]] : null)).filter(Boolean))
const backend = args.backend
if (!backend) throw new Error('Pass --backend <path to the backend repo>')
const SIMPLIFY = args.simplify ?? '10%'
const MIN_MATCH = 0.6

const root = path.resolve(import.meta.dirname, '..')
const cache = path.join(root, '.cache', 'zones')
const seedFile = path.join(backend, 'src', 'main', 'resources', 'seed', 'regions.json')
const countriesFile = path.join(backend, 'src', 'main', 'resources', 'seed', 'countries.json')

const SOURCES = {
  'ne_10m_admin_0_countries.geojson': 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson',
  'ne_10m_admin_1_states_provinces.geojson': 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson',
  'admin1CodesASCII.txt': 'https://download.geonames.org/export/dump/admin1CodesASCII.txt',
  'cities15000.zip': 'https://download.geonames.org/export/dump/cities15000.zip',
}

async function download() {
  fs.mkdirSync(cache, { recursive: true })
  for (const [file, url] of Object.entries(SOURCES)) {
    const target = path.join(cache, file)
    if (fs.existsSync(target)) continue
    console.log('downloading', file)
    const response = await fetch(url)
    if (!response.ok) throw new Error(`${url} answered ${response.status}`)
    fs.writeFileSync(target, Buffer.from(await response.arrayBuffer()))
  }
}

const GENERIC = /\b(province|provincia|county|region|regione|governorate|department|departement|district|prefecture|state|municipality|parish|canton|oblast|city|of|the|de|la|el|al)\b/g
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()
const loose = (s) => norm(s).replace(GENERIC, ' ').replace(/\s+/g, ' ').trim()
const slug = (s) => norm(s).replace(/ /g, '-')
/** A short, readable code for a region made from several polygons (the column holds 40 characters). */
const groupCode = (cc, name, used) => {
  const base = `${cc}-${slug(name)}`.slice(0, 36).replace(/-+$/, '')
  let code = base
  for (let n = 2; used.has(code); n++) code = `${base}-${n}`
  used.add(code)
  return code
}

/** Reads the first file of a zip archive (enough for the single-file GeoNames downloads). */
function unzipFirst(buffer) {
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  const central = buffer.readUInt32LE(end + 16)
  const method = buffer.readUInt16LE(central + 10)
  const size = buffer.readUInt32LE(central + 20)
  const local = buffer.readUInt32LE(central + 42)
  const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28)
  const data = buffer.subarray(start, start + size)
  return (method === 0 ? data : zlib.inflateRawSync(data)).toString('utf8')
}

function inRing(ring, x, y) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function inGeometry(geometry, x, y) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  return polygons.some(([outer, ...holes]) => inRing(outer, x, y) && !holes.some((hole) => inRing(hole, x, y)))
}

async function run(commands, files) {
  return mapshaper.applyCommands(commands, files)
}

/** Links units (polygons) to regions inside one country. Returns a Map unit -> region. */
function link(units, regions) {
  const taken = new Set()
  const links = new Map()
  const attempt = (matches) => {
    for (const unit of units) {
      if (links.has(unit)) continue
      const region = regions.find((r) => !taken.has(r) && matches(unit, r))
      if (region) { links.set(unit, region); taken.add(region) }
    }
  }
  attempt((u, r) => u.geonames && r.geonames === u.geonames)
  attempt((u, r) => u.names.some((n) => norm(n) === norm(r.name)))
  attempt((u, r) => u.names.some((n) => loose(n) && loose(n) === loose(r.name)))
  attempt((u, r) => u.names.some((n) => {
    const [a, b] = [norm(n), norm(r.name)]
    return a.length >= 5 && b.length >= 5 && (a.includes(b) || b.includes(a))
  }))
  // (5) by position: the region whose cities fall inside the polygon
  const votes = []
  for (const unit of units) {
    if (links.has(unit)) continue
    for (const region of regions) {
      const points = taken.has(region) ? null : cities.get(region.geonames)
      if (!points) continue
      const count = points.filter(([x, y]) => unit.shapes.some((shape) => inGeometry(shape, x, y))).length
      if (count > 0) votes.push({ unit, region, count })
    }
  }
  for (const { unit, region } of votes.sort((a, b) => b.count - a.count)) {
    if (links.has(unit) || taken.has(region)) continue
    links.set(unit, region)
    taken.add(region)
  }
  return links
}

await download()
const read = (file) => fs.readFileSync(path.join(cache, file), 'utf8')
const admin0 = JSON.parse(read('ne_10m_admin_0_countries.geojson'))
const admin1 = JSON.parse(read('ne_10m_admin_1_states_provinces.geojson'))
const backendCountries = new Set(JSON.parse(fs.readFileSync(countriesFile, 'utf8')).map((c) => c.code))

// --- the backend's regions, straight from GeoNames
const base = read('admin1CodesASCII.txt').split('\n').filter(Boolean).map((line) => {
  const [code, name] = line.split('\t')
  return { countryCode: code.split('.')[0], name, geonames: code }
}).filter((r) => backendCountries.has(r.countryCode))

// --- cities of the world with 15000+ people, by their GeoNames region code
const cities = new Map()
for (const line of unzipFirst(fs.readFileSync(path.join(cache, 'cities15000.zip'))).split('\n')) {
  const f = line.split('\t')
  if (f.length < 11 || !f[10]) continue
  const code = `${f[8]}.${f[10]}`
  if (!cities.has(code)) cities.set(code, [])
  cities.get(code).push([Number(f[5]), Number(f[4])])
}

// --- countries
// Natural Earth cuts some countries into several shapes (France and its overseas islands, Cyprus and its
// buffer zone) and leaves a few without a country code (Somaliland, Northern Cyprus). Each shape is filed
// under the country that users in it are placed in, and a country becomes one feature of all its shapes.
const ALSO = { SOL: 'SO', CYN: 'CY', CNM: 'CY', ESB: 'CY', WSB: 'CY', USG: 'CU' }
const shapesByCode = new Map()
for (const f of admin0.features) {
  const p = f.properties
  const code = [p.ISO_A2_EH, p.ISO_A2].find((c) => c && c !== '-99') ?? ALSO[p.ADM0_A3]
  if (!code || !backendCountries.has(code)) continue
  if (!shapesByCode.has(code)) shapesByCode.set(code, [])
  shapesByCode.get(code).push({ name: p.NAME_EN ?? p.NAME, geometry: f.geometry, area: (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).reduce((t, [outer]) => t + ringArea(outer), 0) })
}
const countries = []
for (const [code, shapes] of shapesByCode) {
  shapes.sort((a, b) => b.area - a.area)
  const polygons = shapes.flatMap((shape) => (shape.geometry.type === 'Polygon' ? [shape.geometry.coordinates] : shape.geometry.coordinates))
  const geometry = { type: 'MultiPolygon', coordinates: polygons }
  countries.push({ type: 'Feature', properties: { code, name: shapes[0].name, bbox: focusBox(geometry).map((v) => Math.round(v * 100) / 100) }, geometry })
}

// --- regions
const featuresByCountry = new Map()
for (const f of admin1.features) {
  const cc = f.properties.iso_a2
  if (!backendCountries.has(cc)) continue
  if (!featuresByCountry.has(cc)) featuresByCountry.set(cc, [])
  featuresByCountry.get(cc).push(f)
}

/** The three ways of cutting a country, as lists of units; the grouped ones need their geometry merged later. */
function candidates(cc, features) {
  const own = features.map((f) => {
    const p = f.properties
    return { key: p.adm1_code, names: [p.name_en, p.name, p.woe_name, p.gn_name, p.name_local].filter(Boolean), geonames: p.gn_a1_code, geometry: f.geometry, shapes: [f.geometry] }
  })
  const grouped = (field) => {
    const groups = new Map()
    for (const f of features) {
      const value = f.properties[field]
      if (!value) continue
      if (!groups.has(value)) groups.set(value, [])
      groups.get(value).push(f)
    }
    if (groups.size < 2 || groups.size >= features.length) return null
    const used = new Set()
    return [...groups].map(([name, parts]) => ({ key: groupCode(cc, name, used), names: [name], geonames: null, parts, shapes: parts.map((f) => f.geometry), group: `${cc}|${name}` }))
  }
  return [
    { kind: 'own', list: own },
    { kind: 'region', list: grouped('region') },
    { kind: 'geonunit', list: grouped('geonunit') },
  ].filter((c) => c.list)
}

const regions = base.map((r) => ({ ...r }))
const units = []                                  // chosen units with their region, in drawing order
const report = { own: 0, region: 0, geonunit: 0, skipped: [], added: 0 }
for (const [cc, features] of featuresByCountry) {
  const mine = regions.filter((r) => r.countryCode === cc)
  if (features.length < 2) continue               // a country that is one polygon needs no regions on the map
  let best = null
  for (const candidate of candidates(cc, features)) {
    const matched = link(candidate.list, mine).size
    // Overlap relative to the larger side, so a level with many unmatched polygons (101 departments
    // against 13 regions) does not win just because it also matches a few names.
    const score = matched / Math.max(candidate.list.length, mine.length)
    if (!best || score > best.score) best = { ...candidate, matched, score }
  }
  if (!best || best.matched < Math.max(1, Math.ceil(MIN_MATCH * mine.length))) { report.skipped.push(`${cc} (${best?.matched ?? 0}/${mine.length})`); continue }
  const links = link(best.list, mine)
  report[best.kind]++
  const usedNames = new Set(mine.map((r) => norm(r.name)))
  for (const unit of best.list) {
    let region = links.get(unit)
    if (!region) {
      let name = unit.names[0] ?? unit.key
      if (usedNames.has(norm(name))) name = `${name} ${unit.key}`
      usedNames.add(norm(name))
      region = { countryCode: cc, name }
      regions.push(region)
      report.added++
    }
    region.code = unit.key
    units.push({ unit, region, cc })
  }
}

// --- merge the pieces of grouped units (many provinces -> one region)
const toMerge = units.filter(({ unit }) => unit.parts)
if (toMerge.length) {
  const pieces = toMerge.flatMap(({ unit }) => unit.parts.map((f) => ({ type: 'Feature', properties: { group: unit.group }, geometry: f.geometry })))
  const merged = JSON.parse((await run('-i in.json -dissolve group -o out.json format=geojson', { 'in.json': JSON.stringify({ type: 'FeatureCollection', features: pieces }) }))['out.json'])
  const byGroup = new Map(merged.features.map((f) => [f.properties.group, f.geometry]))
  for (const { unit } of toMerge) unit.geometry = byGroup.get(unit.group)
}

// --- write the backend seed
regions.sort((a, b) => a.countryCode.localeCompare(b.countryCode) || a.name.localeCompare(b.name))
const lines = regions.map((r) => JSON.stringify(r.code ? { countryCode: r.countryCode, name: r.name, code: r.code } : { countryCode: r.countryCode, name: r.name }))
fs.writeFileSync(seedFile, '[\n' + lines.join(',\n') + '\n]\n')

// --- write the polygons
const outDir = path.join(root, 'public', 'zones')
fs.rmSync(outDir, { recursive: true, force: true })
fs.mkdirSync(path.join(outDir, 'regions'), { recursive: true })

async function simplify(features) {
  const out = await run(`-i in.json -simplify visvalingam ${SIMPLIFY} keep-shapes -o out.json format=geojson precision=0.001`, {
    'in.json': JSON.stringify({ type: 'FeatureCollection', features }),
  })
  const result = JSON.parse(out['out.json'])
  result.features.forEach((f, i) => { f.properties = features[i].properties })   // mapshaper keeps the order
  return result.features
}

const simplifiedCountries = await simplify(countries)
fs.writeFileSync(path.join(outDir, 'countries.json'), JSON.stringify({ type: 'FeatureCollection', features: simplifiedCountries }))

const polygons = units.map(({ unit, region, cc }) => ({ type: 'Feature', properties: { code: unit.key, name: region.name, cc }, geometry: unit.geometry }))
const simplifiedRegions = await simplify(polygons)
const grouped = new Map()
for (const f of simplifiedRegions) {
  if (!grouped.has(f.properties.cc)) grouped.set(f.properties.cc, [])
  grouped.get(f.properties.cc).push({ type: 'Feature', properties: { code: f.properties.code, name: f.properties.name }, geometry: f.geometry })
}
let bytes = 0
for (const [cc, features] of grouped) {
  const text = JSON.stringify({ type: 'FeatureCollection', features })
  bytes += text.length
  fs.writeFileSync(path.join(outDir, 'regions', `${cc}.json`), text)
}

console.log(`countries.json ${(fs.statSync(path.join(outDir, 'countries.json')).size / 1024).toFixed(0)} KB, ${countries.length} countries`)
console.log(`regions/*.json ${(bytes / 1024 / 1024).toFixed(1)} MB in ${grouped.size} files, ${polygons.length} polygons`)
console.log(`levels used: own ${report.own}, grouped by region field ${report.region}, by geonunit ${report.geonunit}`)
console.log(`countries left without region polygons because no level matched: ${report.skipped.length}`)
console.log(`backend regions: ${base.length} from GeoNames + ${report.added} added = ${regions.length}; ${regions.filter((r) => !r.code).length} have no polygon`)
if (args.verbose) console.log(report.skipped.join(', '))
