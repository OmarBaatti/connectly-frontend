import { AppHeader } from '../components/AppHeader'
import { MapView } from '../map/MapView'
import { useTheme } from '../theme/theme'

/** The home screen: a full-bleed map with glass panels floating above it. */
export function MapPage() {
  const theme = useTheme((s) => s.theme)

  return (
    <div className="relative h-full overflow-hidden">
      <MapView theme={theme} />
      <div className="absolute top-4 right-4 left-4 z-10">
        <AppHeader />
      </div>
    </div>
  )
}
