import type { Map as MapLibreMap } from 'maplibre-gl'
import { useState } from 'react'
import { ChatDrawer } from '../chat/ChatDrawer'
import { AppHeader } from '../components/AppHeader'
import { SheetLayout } from '../layout/SheetLayout'
import { LocationPicker } from '../location/LocationPicker'
import { OnboardingDialog } from '../location/OnboardingDialog'
import { MapView } from '../map/MapView'
import { useMapStore } from '../map/mapStore'
import { PeoplePanel } from '../people/PeoplePanel'
import { InboxPanel } from '../social/InboxPanel'
import { StatsPanel } from '../stats/StatsPanel'
import { SubjectsMenu } from '../subjects/SubjectsMenu'
import { PinLayer } from '../pins/PinLayer'
import { useTheme } from '../theme/theme'
import { ZoneBreadcrumb } from '../zones/ZoneBreadcrumb'
import { ZoneHover } from '../zones/ZoneHover'
import { ZoneLayers } from '../zones/ZoneLayers'

/** The home screen: a full-bleed map with glass panels floating above it. */
export function MapPage() {
  const theme = useTheme((s) => s.theme)
  const [map, setMap] = useState<MapLibreMap | null>(null)

  return (
    <div className="relative h-full overflow-hidden">
      <MapView
        theme={theme}
        onReady={(ready) => {
          setMap(ready)
          useMapStore.getState().setMap(ready)
          // Only in builds made for the browser tests (VITE_E2E=1): lets them find where a place is on screen.
          if (import.meta.env.VITE_E2E) (window as unknown as { __map: MapLibreMap | null }).__map = ready
        }}
      />
      <ZoneLayers map={map} />
      <PinLayer map={map} />
      <div className="pointer-events-none absolute top-4 right-4 left-4 z-10 flex flex-col gap-2">
        <div className="pointer-events-auto">
          <AppHeader onMap />
        </div>
        <ZoneBreadcrumb />
      </div>
      <LocationPicker map={map} />
      <SubjectsMenu />
      <PeoplePanel />
      <InboxPanel />
      <StatsPanel />
      <ChatDrawer />
      <SheetLayout />
      <ZoneHover />
      <OnboardingDialog />
    </div>
  )
}
