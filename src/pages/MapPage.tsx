import type { Map as MapLibreMap } from 'maplibre-gl'
import { useState } from 'react'
import { ChatDrawer } from '../chat/ChatDrawer'
import { AppHeader } from '../components/AppHeader'
import { SheetLayout } from '../layout/SheetLayout'
import { LocationPicker } from '../location/LocationPicker'
import { OnboardingDialog } from '../location/OnboardingDialog'
import { Daylight } from '../map/Daylight'
import { MapView } from '../map/MapView'
import { ProjectionToggle } from '../map/ProjectionToggle'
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

/** The home screen: a bar on top, the map in the middle, and solid panels docked to its sides. */
export function MapPage() {
  const theme = useTheme((s) => s.theme)
  const [map, setMap] = useState<MapLibreMap | null>(null)

  return (
    <div className="flex h-full flex-col overflow-hidden bg-page">
      <AppHeader onMap />
      <div className="relative flex min-h-0 flex-1">
        <PeoplePanel />
        <InboxPanel />
        <StatsPanel />
        <div className="relative min-w-0 flex-1 overflow-hidden">
          <MapView
            theme={theme}
            onReady={(ready) => {
              setMap(ready)
              useMapStore.getState().setMap(ready)
              // Only in builds made for the browser tests (VITE_E2E=1): lets them find where a place is on screen.
              if (import.meta.env.VITE_E2E) (window as unknown as { __map: MapLibreMap | null }).__map = ready
            }}
          />
          <Daylight map={map} />
          <ZoneLayers map={map} />
          <PinLayer map={map} />
          <div className="pointer-events-none absolute top-3 left-3 z-10">
            <ZoneBreadcrumb />
          </div>
          <LocationPicker map={map} />
          <SubjectsMenu />
          <ProjectionToggle />
          <ZoneHover />
        </div>
        <ChatDrawer />
      </div>
      <SheetLayout />
      <OnboardingDialog />
    </div>
  )
}
