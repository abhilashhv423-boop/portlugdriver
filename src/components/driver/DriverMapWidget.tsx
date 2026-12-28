import {useEffect} from 'react';
import {AdvancedMarker, Map, useMap} from '@vis.gl/react-google-maps';
import {Truck} from 'lucide-react';
import type {DriverLiveLocation} from '../../types';

const DEFAULT_CENTER = {lat: 12.9716, lng: 77.5946};

function AutoCenterController({location}: {location: DriverLiveLocation | null}) {
  const map = useMap();
  useEffect(() => {
    if (!map || !location) return;
    map.panTo({lat: location.lat, lng: location.lng});
    if ((map.getZoom() ?? 0) < 14) {
      map.setZoom(15);
    }
  }, [map, location?.lat, location?.lng]);
  return null;
}

export function DriverMapWidget({
  liveLocation,
  vehicleLabel,
  isOnline,
}: {
  liveLocation: DriverLiveLocation | null;
  vehicleLabel: string;
  isOnline: boolean;
}) {
  const center = liveLocation
    ? {lat: liveLocation.lat, lng: liveLocation.lng}
    : DEFAULT_CENTER;

  return (
    <div className="relative w-full h-full">
      <Map
        defaultCenter={center}
        defaultZoom={liveLocation ? 15 : 12}
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        gestureHandling="greedy"
        disableDefaultUI={false}
        zoomControl
        streetViewControl={false}
        mapTypeControl={false}
        fullscreenControl={false}
        className="w-full h-full"
      >
        <AutoCenterController location={liveLocation} />

        {liveLocation && (
          <AdvancedMarker
            position={{lat: liveLocation.lat, lng: liveLocation.lng}}
            zIndex={30}
          >
            <div className="flex flex-col items-center">
              <div
                className={`w-11 h-11 rounded-full border-2 border-white shadow-lg flex items-center justify-center ${
                  isOnline
                    ? 'bg-[#111315] text-[#F5B800]'
                    : 'bg-[#5C6066] text-white'
                }`}
                style={
                  typeof liveLocation.heading === 'number'
                    ? {transform: `rotate(${liveLocation.heading}deg)`}
                    : undefined
                }
              >
                <Truck className="w-5 h-5" />
              </div>
              <div className="mt-1 px-2 py-0.5 rounded bg-[#111315] text-white text-[10px] font-mono font-bold shadow whitespace-nowrap">
                {vehicleLabel}
              </div>
            </div>
          </AdvancedMarker>
        )}
      </Map>

      {/* Bottom-left live telemetry HUD */}
      <div className="absolute bottom-3 left-3 right-3 sm:right-auto bg-[#111315]/95 text-white rounded-xl px-3.5 py-2.5 shadow-lg border border-white/10 text-[11px] font-mono flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1.5 font-sans font-bold">
          <span
            className={`w-2 h-2 rounded-full ${
              liveLocation ? 'bg-[#4ADE80]' : 'bg-[#F5B800]'
            }`}
          />
          {liveLocation ? 'GPS active' : 'Waiting for GPS'}
        </span>
        {liveLocation && (
          <>
            <span>
              {liveLocation.lat.toFixed(4)}, {liveLocation.lng.toFixed(4)}
            </span>
            {typeof liveLocation.speedKmh === 'number' && (
              <span>{Math.round(liveLocation.speedKmh)} km/h</span>
            )}
            <span className="text-[#B6BAC2]">
              Updated{' '}
              {new Date(liveLocation.updatedAt).toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
