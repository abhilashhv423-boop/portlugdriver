import {useEffect, useRef, useState} from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  MapMouseEvent,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Crosshair,
  Layers,
  LocateFixed,
  Navigation,
  Radio,
  Truck,
} from 'lucide-react';
import {
  LatLngLiteral,
  PlacePoint,
  RouteSummary,
  TripStatus,
} from '../types';
import {formatDuration} from '../data/vehicles';

interface LiveMapCanvasProps {
  pickup: PlacePoint | null;
  stop: PlacePoint | null;
  drop: PlacePoint | null;
  pickingTarget: 'pickup' | 'stop' | 'drop' | null;
  onMapPick: (coords: LatLngLiteral) => void;
  onLocateUser: () => void;
  isLocating: boolean;
  onRouteComputed: (summary: RouteSummary | null) => void;
  onRouteError: (message: string | null) => void;
  onRouteLoading: (loading: boolean) => void;
  routeSummary: RouteSummary | null;
  activeTripStatus: TripStatus | null;
  driverPosition: LatLngLiteral | null;
  driverVehicleLabel?: string;
  driverHeading?: number | null;
  driverSpeedKmh?: number | null;
  locationUpdatedAt?: string | null;
  isLiveGps?: boolean;
}

function haversineKm(a: LatLngLiteral, b: LatLngLiteral): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function FollowVehicleController({
  position,
  enabled,
}: {
  position: LatLngLiteral | null;
  enabled: boolean;
}) {
  const map = useMap();
  useEffect(() => {
    if (!map || !enabled || !position) return;
    map.panTo(position);
    if ((map.getZoom() ?? 12) < 14) {
      map.setZoom(15);
    }
  }, [map, enabled, position?.lat, position?.lng]);
  return null;
}

const DEFAULT_CENTER: LatLngLiteral = {lat: 12.9716, lng: 77.5946};

function serializePoint(pt: LatLngLiteral | null | undefined): string {
  if (!pt) return '';
  return `${pt.lat.toFixed(5)},${pt.lng.toFixed(5)}`;
}

function isQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err);
  return (
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('QuotaExceeded') ||
    text.includes('429')
  );
}

type ComputeRoutesPromise = ReturnType<
  typeof google.maps.routes.Route.computeRoutes
>;

function RouteController({
  pickup,
  stop,
  drop,
  onRouteComputed,
  onRouteError,
  onRouteLoading,
  recenterNonce,
}: {
  pickup: PlacePoint | null;
  stop: PlacePoint | null;
  drop: PlacePoint | null;
  onRouteComputed: (summary: RouteSummary | null) => void;
  onRouteError: (message: string | null) => void;
  onRouteLoading: (loading: boolean) => void;
  recenterNonce: number;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const lastViewportRef = useRef<google.maps.LatLngBounds | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ComputeRoutesPromise;
  } | null>(null);

  const pickupRef = useRef(pickup);
  const stopRef = useRef(stop);
  const dropRef = useRef(drop);
  const onComputedRef = useRef(onRouteComputed);
  const onErrorRef = useRef(onRouteError);
  const onLoadingRef = useRef(onRouteLoading);

  useEffect(() => {
    pickupRef.current = pickup;
    stopRef.current = stop;
    dropRef.current = drop;
    onComputedRef.current = onRouteComputed;
    onErrorRef.current = onRouteError;
    onLoadingRef.current = onRouteLoading;
  });

  const pickupKey = serializePoint(pickup?.location);
  const stopKey = serializePoint(stop?.location);
  const dropKey = serializePoint(drop?.location);

  useEffect(() => {
    if (!pickupKey || !dropKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      lastViewportRef.current = null;
      inFlightRef.current = null;
      onComputedRef.current(null);
      onErrorRef.current(null);
      onLoadingRef.current(false);

      if (map && pickupKey && pickupRef.current) {
        map.panTo(pickupRef.current.location);
        if ((map.getZoom() ?? 12) < 13) {
          map.setZoom(14);
        }
      } else if (map && dropKey && dropRef.current) {
        map.panTo(dropRef.current.location);
        if ((map.getZoom() ?? 12) < 13) {
          map.setZoom(14);
        }
      }
      return;
    }

    if (!routesLib || !map) return;

    const requestKey = `${pickupKey}->${stopKey}->${dropKey}:DRIVING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      onLoadingRef.current(false);
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: ComputeRoutesPromise;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const currentPickup = pickupRef.current;
      const currentStop = stopRef.current;
      const currentDrop = dropRef.current;
      if (!currentPickup || !currentDrop) return;

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: currentPickup.location,
        destination: currentDrop.location,
        ...(currentStop
          ? {intermediates: [{location: currentStop.location}]}
          : {}),
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = {key: requestKey, promise: activePromise};
    }

    onErrorRef.current(null);
    onLoadingRef.current(true);

    activePromise
      .then(({routes}) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onLoadingRef.current(false);

        if (!routes || routes.length === 0) {
          onComputedRef.current(null);
          onErrorRef.current('No driving route found between these points.');
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        const extractedPath: LatLngLiteral[] = [];

        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#111315',
            strokeWeight: 5,
            strokeOpacity: 0.92,
          });
          polyline.setMap(map);

          const path = polyline.getPath();
          if (path) {
            for (let i = 0; i < path.getLength(); i += 1) {
              const pt = path.getAt(i);
              extractedPath.push({lat: pt.lat(), lng: pt.lng()});
            }
          }
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          lastViewportRef.current = primaryRoute.viewport;
          map.fitBounds(primaryRoute.viewport, {
            top: 72,
            right: 56,
            bottom: 72,
            left: 56,
          });
        }

        onComputedRef.current({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
          path:
            extractedPath.length > 1
              ? extractedPath
              : [pickupRef.current!.location, dropRef.current!.location],
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onLoadingRef.current(false);
        onComputedRef.current(null);
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onErrorRef.current(
          'Unable to compute route right now. Verify locations or try again.'
        );
        console.error('Error computing routes:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, pickupKey, stopKey, dropKey]);

  useEffect(() => {
    if (recenterNonce === 0 || !map) return;
    if (lastViewportRef.current) {
      map.fitBounds(lastViewportRef.current, {
        top: 72,
        right: 56,
        bottom: 72,
        left: 56,
      });
    } else if (pickupRef.current) {
      map.panTo(pickupRef.current.location);
      map.setZoom(14);
    }
  }, [recenterNonce, map]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

export function LiveMapCanvas({
  pickup,
  stop,
  drop,
  pickingTarget,
  onMapPick,
  onLocateUser,
  isLocating,
  onRouteComputed,
  onRouteError,
  onRouteLoading,
  routeSummary,
  activeTripStatus,
  driverPosition,
  driverVehicleLabel,
  driverHeading,
  driverSpeedKmh,
  locationUpdatedAt,
  isLiveGps,
}: LiveMapCanvasProps) {
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [recenterNonce, setRecenterNonce] = useState(0);
  const [followVehicle, setFollowVehicle] = useState(false);

  const remainingKm =
    driverPosition && drop ? haversineKm(driverPosition, drop.location) : null;

  const updatedLabel = locationUpdatedAt
    ? new Date(locationUpdatedAt).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  const handleMapClick = (event: MapMouseEvent) => {
    if (!pickingTarget || !event.detail.latLng) return;
    onMapPick({
      lat: event.detail.latLng.lat,
      lng: event.detail.latLng.lng,
    });
  };

  return (
    <div
      className={`relative w-full h-full min-h-[380px] bg-[#ECECE7] overflow-hidden ${
        pickingTarget ? 'cursor-crosshair' : ''
      }`}
    >
      <GoogleMap
        mapId="DEMO_MAP_ID"
        mapTypeId={mapTypeId}
        defaultCenter={DEFAULT_CENTER}
        defaultZoom={12}
        gestureHandling="greedy"
        disableDefaultUI
        zoomControl
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        onClick={handleMapClick}
        style={{width: '100%', height: '100%'}}
      >
        <RouteController
          pickup={pickup}
          stop={stop}
          drop={drop}
          onRouteComputed={onRouteComputed}
          onRouteError={onRouteError}
          onRouteLoading={onRouteLoading}
          recenterNonce={recenterNonce}
        />

        <FollowVehicleController
          position={driverPosition}
          enabled={followVehicle}
        />

        {pickup && (
          <AdvancedMarker position={pickup.location} zIndex={20}>
            <div className="flex flex-col items-center">
              <div className="px-2 py-0.5 mb-1 rounded-md bg-[#111315] text-white text-[11px] font-semibold shadow-md whitespace-nowrap">
                Pickup
              </div>
              <div className="w-7 h-7 rounded-full bg-[#F5B800] border-[3px] border-[#111315] shadow-md flex items-center justify-center text-[#111315] text-xs font-extrabold">
                A
              </div>
            </div>
          </AdvancedMarker>
        )}

        {stop && (
          <AdvancedMarker position={stop.location} zIndex={18}>
            <div className="flex flex-col items-center">
              <div className="px-2 py-0.5 mb-1 rounded-md bg-[#2563EB] text-white text-[11px] font-semibold shadow-md whitespace-nowrap">
                Stop
              </div>
              <div className="w-6 h-6 rounded-full bg-white border-[3px] border-[#2563EB] shadow-md flex items-center justify-center text-[#2563EB] text-[10px] font-extrabold">
                S
              </div>
            </div>
          </AdvancedMarker>
        )}

        {drop && (
          <AdvancedMarker position={drop.location} zIndex={19}>
            <div className="flex flex-col items-center">
              <div className="px-2 py-0.5 mb-1 rounded-md bg-[#DC2626] text-white text-[11px] font-semibold shadow-md whitespace-nowrap">
                Drop
              </div>
              <div className="w-7 h-7 rounded-md bg-[#DC2626] border-[3px] border-white shadow-md flex items-center justify-center text-white text-xs font-extrabold">
                B
              </div>
            </div>
          </AdvancedMarker>
        )}

        {driverPosition && activeTripStatus && activeTripStatus !== 'completed' && (
          <AdvancedMarker position={driverPosition} zIndex={30}>
            <div className="flex flex-col items-center">
              {driverVehicleLabel && (
                <div className="px-2 py-0.5 mb-1 rounded-md bg-[#111315] text-[#F5B800] text-[11px] font-semibold shadow-md whitespace-nowrap flex items-center gap-1">
                  {isLiveGps && <Radio className="w-3 h-3 text-[#4ADE80]" />}
                  <span>{driverVehicleLabel}</span>
                </div>
              )}
              <div
                className="w-10 h-10 rounded-full bg-[#111315] border-[3px] border-[#F5B800] shadow-lg flex items-center justify-center text-[#F5B800] transition-transform duration-300"
                style={
                  typeof driverHeading === 'number'
                    ? {transform: `rotate(${Math.round(driverHeading)}deg)`}
                    : undefined
                }
              >
                <Truck className="w-5 h-5" />
              </div>
            </div>
          </AdvancedMarker>
        )}
      </GoogleMap>

      {/* Active pin-picking instruction banner */}
      {pickingTarget && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 px-4 py-2 rounded-lg bg-[#111315] text-white text-xs font-medium shadow-lg whitespace-nowrap">
          Click anywhere on the map to set your{' '}
          {pickingTarget === 'pickup'
            ? 'pickup'
            : pickingTarget === 'stop'
            ? 'extra stop'
            : 'drop-off'}{' '}
          location
        </div>
      )}

      {/* Clean route summary overlay */}
      {routeSummary && !pickingTarget && (
        <div className="absolute top-4 left-4 z-10 bg-white/95 backdrop-blur-sm border border-[#E4E4E0] rounded-xl px-4 py-2.5 shadow-sm flex items-center gap-4">
          <div>
            <div className="text-[11px] font-medium text-[#5C6066]">
              Road distance
            </div>
            <div className="text-sm font-bold font-mono tabular-nums text-[#111315]">
              {(routeSummary.distanceMeters / 1000).toFixed(1)} km
            </div>
          </div>
          <div className="w-px h-7 bg-[#E4E4E0]" aria-hidden="true" />
          <div>
            <div className="text-[11px] font-medium text-[#5C6066]">
              Est. transit
            </div>
            <div className="text-sm font-bold font-mono tabular-nums text-[#111315]">
              {formatDuration(routeSummary.durationMillis / 60000)}
            </div>
          </div>
        </div>
      )}

      {/* Live Vehicle Monitoring Overlay */}
      {driverPosition && activeTripStatus && activeTripStatus !== 'completed' && !pickingTarget && (
        <div className="absolute bottom-4 left-4 right-16 sm:right-auto z-10 bg-[#111315]/95 backdrop-blur-sm text-white rounded-xl px-4 py-2.5 shadow-lg flex flex-wrap items-center gap-x-4 gap-y-1.5 border border-white/10">
          <div className="flex items-center gap-1.5">
            <Radio
              className={`w-3.5 h-3.5 ${
                isLiveGps ? 'text-[#4ADE80]' : 'text-[#F5B800]'
              }`}
            />
            <span className="text-xs font-bold">
              {isLiveGps ? 'Live GPS' : 'Route preview'}
            </span>
          </div>
          {remainingKm !== null && (
            <div className="text-xs font-mono tabular-nums text-[#E4E4E0]">
              {remainingKm.toFixed(1)} km left
            </div>
          )}
          {typeof driverSpeedKmh === 'number' && (
            <div className="text-xs font-mono tabular-nums text-[#F5B800]">
              {Math.round(driverSpeedKmh)} km/h
            </div>
          )}
          {updatedLabel && (
            <div className="text-[11px] font-mono text-[#B6BAC2]">
              Updated {updatedLabel}
            </div>
          )}
        </div>
      )}

      {/* Floating map utility buttons */}
      <div className="absolute right-4 bottom-24 lg:bottom-8 z-10 flex flex-col gap-2">
        {driverPosition && activeTripStatus && activeTripStatus !== 'completed' && (
          <button
            type="button"
            onClick={() => setFollowVehicle((prev) => !prev)}
            title={followVehicle ? 'Stop following vehicle' : 'Follow moving vehicle'}
            className={`w-10 h-10 rounded-lg border shadow-sm flex items-center justify-center transition-colors cursor-pointer ${
              followVehicle
                ? 'bg-[#111315] border-[#F5B800] text-[#F5B800]'
                : 'bg-white border-[#E4E4E0] text-[#111315] hover:bg-[#F7F7F5]'
            }`}
          >
            <Crosshair className="w-4 h-4" />
          </button>
        )}
        <button
          type="button"
          onClick={onLocateUser}
          disabled={isLocating}
          title="Use my current location as pickup"
          className="w-10 h-10 rounded-lg bg-white border border-[#E4E4E0] shadow-sm flex items-center justify-center text-[#111315] hover:bg-[#F7F7F5] transition-colors cursor-pointer disabled:opacity-60"
        >
          <LocateFixed className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setFollowVehicle(false);
            setRecenterNonce((n) => n + 1);
          }}
          title="Recenter route"
          className="w-10 h-10 rounded-lg bg-white border border-[#E4E4E0] shadow-sm flex items-center justify-center text-[#111315] hover:bg-[#F7F7F5] transition-colors cursor-pointer"
        >
          <Navigation className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() =>
            setMapTypeId((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'))
          }
          title="Switch map layer"
          className="w-10 h-10 rounded-lg bg-white border border-[#E4E4E0] shadow-sm flex items-center justify-center text-[#111315] hover:bg-[#F7F7F5] transition-colors cursor-pointer"
        >
          <Layers className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
