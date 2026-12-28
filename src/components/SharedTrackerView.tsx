import {useEffect, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Radio,
  Truck,
} from 'lucide-react';
import {formatDuration, getVehicleById} from '../data/vehicles';
import {
  LiveVehicleLocation,
  LoadConfirmedStatus,
  PlacePoint,
  RouteSummary,
  TripStatus,
} from '../types';
import {LiveMapCanvas} from './LiveMapCanvas';

interface SharedTripPayload {
  id: string;
  status: TripStatus;
  vehicleId: string;
  loadConfirmed: LoadConfirmedStatus;
  loadConfirmedAt: string | null;
  distanceKm: number;
  durationMin: number;
  pickup: PlacePoint | null;
  stop: PlacePoint | null;
  drop: PlacePoint | null;
  driver: {
    name: string;
    vehicleNumber: string;
    rating: number;
  };
  liveLocation: LiveVehicleLocation | null;
}

const STATUS_LABEL: Record<TripStatus, string> = {
  matching: 'Assigning vehicle',
  en_route_pickup: 'Heading to pickup',
  arrived_pickup: 'At pickup — waiting for load',
  in_transit: 'Goods in transit',
  completed: 'Delivered',
  cancelled: 'Cancelled',
};

export function SharedTrackerView({token}: {token: string}) {
  const [data, setData] = useState<SharedTripPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const res = await fetch(`/api/track/${encodeURIComponent(token)}`);
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body?.error || 'Tracking link unavailable.');
        }
        const json = (await res.json()) as SharedTripPayload;
        if (!active) return;
        setData(json);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load live vehicle location.'
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    const timer = window.setInterval(() => void load(), 3000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex flex-col items-center justify-center gap-3 p-6">
        <div className="text-xl font-extrabold text-[#111315]">PortLug</div>
        <Loader2 className="w-5 h-5 animate-spin text-[#5C6066]" />
        <p className="text-xs text-[#5C6066]">Loading live vehicle location…</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center p-6">
        <div className="max-w-sm w-full bg-white border border-[#E4E4E0] rounded-2xl p-6 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-[#DC2626] mx-auto" />
          <h1 className="text-lg font-extrabold text-[#111315]">
            Live link unavailable
          </h1>
          <p className="text-xs text-[#5C6066]">
            {error || 'This tracking link is invalid or has expired.'}
          </p>
          <a
            href="/"
            className="inline-block mt-2 px-4 py-2 rounded-xl bg-[#111315] text-white text-xs font-bold"
          >
            Open PortLug
          </a>
        </div>
      </div>
    );
  }

  const vehicle = getVehicleById(data.vehicleId);
  const livePos = data.liveLocation
    ? {lat: data.liveLocation.lat, lng: data.liveLocation.lng}
    : data.status === 'arrived_pickup' && data.pickup
    ? data.pickup.location
    : null;

  return (
    <div className="h-[100dvh] flex flex-col bg-[#F7F7F5] text-[#111315]">
      <header className="h-14 bg-white border-b border-[#E4E4E0] px-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-base font-extrabold tracking-tight text-[#111315] shrink-0">
            PortLug
          </span>
          <span className="text-xs font-mono text-[#5C6066] truncate">
            {data.id}
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md bg-[#F5B800]/25 text-[#111315] whitespace-nowrap shrink-0">
          <Radio
            className={`w-3.5 h-3.5 ${
              data.liveLocation ? 'text-[#166534]' : 'text-[#B45309]'
            }`}
          />
          {data.liveLocation ? 'Live GPS' : 'Awaiting GPS'}
        </span>
      </header>

      <div className="flex-1 relative min-h-0">
        <LiveMapCanvas
          pickup={data.pickup}
          stop={data.stop}
          drop={data.drop}
          pickingTarget={null}
          onMapPick={() => {}}
          onLocateUser={() => {}}
          isLocating={false}
          onRouteComputed={setRouteSummary}
          onRouteError={() => {}}
          onRouteLoading={() => {}}
          routeSummary={routeSummary}
          activeTripStatus={data.status}
          driverPosition={livePos}
          driverVehicleLabel={`${vehicle.shortName}${
            data.driver.vehicleNumber ? ` · ${data.driver.vehicleNumber}` : ''
          }`}
          driverHeading={data.liveLocation?.heading ?? null}
          driverSpeedKmh={data.liveLocation?.speedKmh ?? null}
          locationUpdatedAt={data.liveLocation?.updatedAt ?? null}
          isLiveGps={Boolean(data.liveLocation)}
        />
      </div>

      {/* Bottom mobile tracking sheet */}
      <div className="bg-white border-t border-[#E4E4E0] p-4 sm:p-5 space-y-3 shrink-0 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-[#111315]">
              {STATUS_LABEL[data.status]}
            </div>
            <div className="text-xs text-[#5C6066] mt-0.5 truncate">
              {vehicle.name} · {data.driver.name}{' '}
              {data.driver.vehicleNumber
                ? `(${data.driver.vehicleNumber})`
                : ''}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#111315] text-[#F5B800] flex items-center justify-center shrink-0">
            <Truck className="w-4 h-4" />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E4E4E0] text-center">
          <div>
            <div className="text-[11px] text-[#5C6066]">Distance</div>
            <div className="text-xs font-mono font-bold text-[#111315]">
              {data.distanceKm.toFixed(1)} km
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#5C6066]">Est. time</div>
            <div className="text-xs font-mono font-bold text-[#111315]">
              {formatDuration(data.durationMin)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#5C6066]">Load status</div>
            <div className="text-xs font-bold text-[#111315] inline-flex items-center gap-1">
              {data.loadConfirmed === 'yes' ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#166534]" />
                  <span className="text-[#166534]">Filled</span>
                </>
              ) : data.loadConfirmed === 'no' ? (
                <span className="text-[#B45309]">Not yet</span>
              ) : (
                <span className="text-[#5C6066]">Pending</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
