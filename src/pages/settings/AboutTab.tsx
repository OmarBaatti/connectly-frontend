const CREDITS = [
  { name: '© OpenStreetMap contributors', href: 'https://www.openstreetmap.org/copyright', note: 'Map data (ODbL licence)' },
  { name: 'OpenFreeMap', href: 'https://openfreemap.org', note: 'Hosting of the map tiles' },
  { name: 'OpenMapTiles', href: 'https://openmaptiles.org', note: 'Map tile schema' },
  { name: 'Natural Earth', href: 'https://www.naturalearthdata.com', note: 'Country and region shapes (public domain)' },
  { name: 'GeoNames', href: 'https://www.geonames.org', note: 'Region names and cities (CC BY 4.0)' },
  { name: 'MapLibre GL JS', href: 'https://maplibre.org', note: 'The map engine' },
]

export function AboutTab() {
  return (
    <div className="flex max-w-lg flex-col gap-6 text-sm">
      <p className="text-ink-soft">
        Connectly connects people through where they live and what they care about: a chat for every country and region,
        and for every subject. You decide how much of your location other people see.
      </p>
      <section aria-labelledby="credits-heading">
        <h2 id="credits-heading" className="mb-3 font-medium">
          Map credits
        </h2>
        <ul className="flex flex-col gap-2">
          {CREDITS.map((credit) => (
            <li key={credit.href}>
              <a href={credit.href} target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">
                {credit.name}
              </a>
              <span className="text-ink-soft"> · {credit.note}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
