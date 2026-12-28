import {useCallback, useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  LocateFixed,
  Mail,
  Navigation,
  Package,
  Phone,
  Radio,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  LUGGAGE_CATEGORIES,
  formatCurrency,
  formatDuration,
  getVehicleById,
} from '../data/vehicles';
import {
  LiveVehicleLocation,
  LoadConfirmedStatus,
  PlacePoint,
  RouteSummary,
  TripStatus,
} from '../types';
import {LiveMapCanvas} from './LiveMapCanvas';

interface DriverJobPayload {
  id: string;
  status: TripStatus;
  vehicleId: string;
  loadConfirmed: LoadConfirmedStatus;
  loadConfirmedAt: string | null;
  distanceKm: number;
  durationMin: number;
  paymentMethod: string;
  fareTotal: number;
  scheduledFor: string | null;
  luggageCategory: string;
  helperCount: number;
  goodsProtected: boolean;
  pickup: PlacePoint | null;
  stop: PlacePoint | null;
  drop: PlacePoint | null;
  clientRedacted: boolean;
  client: {
    name: string;
    phone: string;
    email: string;
  };
  receiverName: string;
  receiverPhone: string;
  notes: string;
  driver: {
    name: string;
    vehicleNumber: string;
  };
  liveLocation: LiveVehicleLocation | null;
}

const STATUS_LABEL: Record<TripStatus, string> = {
  matching: 'New booking assigned',
  en_route_pickup: 'Heading to pickup',
  arrived_pickup: 'At pickup — load check',
  in_transit: 'Goods in transit',
  completed: 'Delivered',
  cancelled: 'Cancelled',
};

const DRIVER_NEXT_ACTION: Partial<
  Record<TripStatus, {next: TripStatus; label: string}>
> = {
  matching: {next: 'en_route_pickup', label: 'Start heading to pickup'},
  en_route_pickup: {next: 'arrived_pickup', label: 'Arrived at pickup'},
  arrived_pickup: {next: 'in_transit', label: 'Start transit'},
  in_transit: {next: 'completed', label: 'Mark delivered'},
};

function safeTelHref(phone: string): string {
  const cleaned = phone.replace(/[^0-9+]/g, '');
  return cleaned.length >= 6 ? `tel:${cleaned}` : '#';
}

function mapsDirUrl(point: PlacePoint | null): string | null {
  if (!point) return null;
  const {lat, lng} = point.location;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${lat},${lng}`
  )}`;
}

export function DriverJobView({token}: {token: string}) {
  const [job, setJob] = useState<DriverJobPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const watchIdRef = useRef<number | null>(null);
  const lastPushRef = useRef<number>(0);

  const fetchJob = useCallback(async () => {
    try {
      const res = await fetch(`/api/driver/${encodeURIComponent(token)}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || 'Driver job link unavailable.');
      }
      const data = (await res.json()) as DriverJobPayload;
      setJob(data);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load booking details.'
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void fetchJob();
    const timer = window.setInterval(() => void fetchJob(), 2500);
    return () => window.clearInterval(timer);
  }, [fetchJob]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, []);

  const handleToggleGps = () => {
    if (isBroadcasting) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setIsBroadcasting(false);
      setGpsError(null);
      return;
    }

    if (!navigator.geolocation) {
      setGpsError('GPS is not supported on this device/browser.');
      return;
    }

    setGpsError(null);
    setIsBroadcasting(true);
    lastPushRef.current = 0;

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const now = Date.now();
        if (now - lastPushRef.current < 2500) return;
        lastPushRef.current = now;

        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const heading =
          typeof position.coords.heading === 'number' &&
          Number.isFinite(position.coords.heading)
            ? position.coords.heading
            : null;
        const speedKmh =
          typeof position.coords.speed === 'number' &&
          Number.isFinite(position.coords.speed) &&
          position.coords.speed >= 0
            ? position.coords.speed * 3.6
            : null;

        void fetch(`/api/driver/${encodeURIComponent(token)}/location`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({lat, lng, heading, speedKmh}),
        })
          .then(async (res) => {
            if (!res.ok) return;
            const json = await res.json();
            if (json?.liveLocation) {
              setJob((prev) =>
                prev ? {...prev, liveLocation: json.liveLocation} : prev
              );
            }
          })
          .catch(() => {});
      },
      () => {
        setGpsError(
          'Location permission denied. Enable GPS to share live vehicle location.'
        );
        setIsBroadcasting(false);
        if (watchIdRef.current !== null && navigator.geolocation) {
          navigator.geolocation.clearWatch(watchIdRef.current);
          watchIdRef.current = null;
        }
      },
      {enableHighAccuracy: true, maximumAge: 2000, timeout: 10000}
    );
  };

  const handleAdvanceStatus = async (nextStatus: TripStatus) => {
    setUpdatingStatus(true);
    setError(null);
    try {
      const res = await fetch(`/api/driver/${encodeURIComponent(token)}/status`, {
        method: 'PATCH',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({status: nextStatus}),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || 'Could not update trip status.');
      }
      await fetchJob();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update trip status.'
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex flex-col items-center justify-center gap-3 p-6">
        <div className="text-xl font-extrabold text-[#111315]">PortLug Driver</div>
        <Loader2 className="w-5 h-5 animate-spin text-[#5C6066]" />
        <p className="text-xs text-[#5C6066]">Loading client booking sheet…</p>
      </div>
    );
  }

  if (error && !job) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center p-6">
        <div className="max-w-sm w-full bg-white border border-[#E4E4E0] rounded-2xl p-6 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-[#DC2626] mx-auto" />
          <h1 className="text-lg font-extrabold text-[#111315]">
            Driver link unavailable
          </h1>
          <p className="text-xs text-[#5C6066]">{error}</p>
        </div>
      </div>
    );
  }

  if (!job) return null;

  const vehicle = getVehicleById(job.vehicleId);
  const luggageLabel =
    LUGGAGE_CATEGORIES.find((c) => c.id === job.luggageCategory)?.label ??
    'Luggage';
  const nextStep = DRIVER_NEXT_ACTION[job.status];
  const isClosed = job.status === 'completed' || job.status === 'cancelled';
  const pickupNav = mapsDirUrl(job.pickup);
  const dropNav = mapsDirUrl(job.drop);
  const livePos = job.liveLocation
    ? {lat: job.liveLocation.lat, lng: job.liveLocation.lng}
    : job.status === 'arrived_pickup' && job.pickup
    ? job.pickup.location
    : null;

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111315] flex flex-col">
      <header className="h-14 bg-[#111315] text-white px-4 flex items-center justify-between gap-3 sticky top-0 z-20 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-base font-extrabold tracking-tight text-[#F5B800] shrink-0">
            PortLug Driver
          </span>
          <span className="text-xs font-mono text-[#D4D4CE] truncate">
            {job.id}
          </span>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-white/10 text-white whitespace-nowrap shrink-0">
          {STATUS_LABEL[job.status]}
        </span>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 p-4">
        {/* Left: Client & Job Info */}
        <section className="lg:col-span-5 space-y-4">
          {/* Live Client Load Approval Banner (Yes -> OK) */}
          {!isClosed && (
            <div
              className={`rounded-2xl p-4 border flex items-start gap-3 ${
                job.loadConfirmed === 'yes'
                  ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#166534]'
                  : job.loadConfirmed === 'no'
                  ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]'
                  : 'bg-white border-[#E4E4E0] text-[#111315]'
              }`}
            >
              {job.loadConfirmed === 'yes' ? (
                <CheckCircle2 className="w-6 h-6 text-[#166534] shrink-0 mt-0.5" />
              ) : (
                <Clock
                  className={`w-6 h-6 shrink-0 mt-0.5 ${
                    job.loadConfirmed === 'no'
                      ? 'text-[#B45309]'
                      : 'text-[#5C6066]'
                  }`}
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-extrabold tracking-tight">
                    {job.loadConfirmed === 'yes'
                      ? 'OK — Load filled'
                      : job.loadConfirmed === 'no'
                      ? 'WAIT — Not filled yet'
                      : 'Waiting for client OK'}
                  </span>
                  {job.loadConfirmed === 'yes' && (
                    <span className="text-xs font-mono font-extrabold px-2 py-0.5 rounded bg-[#166534] text-white shrink-0">
                      OK
                    </span>
                  )}
                </div>
                <p
                  className={`text-xs mt-0.5 leading-relaxed ${
                    job.loadConfirmed === 'yes'
                      ? 'text-[#166534]/90'
                      : job.loadConfirmed === 'no'
                      ? 'text-[#92400E]/90'
                      : 'text-[#5C6066]'
                  }`}
                >
                  {job.loadConfirmed === 'yes'
                    ? `Client tapped Yes${
                        job.loadConfirmedAt
                          ? ` at ${new Date(job.loadConfirmedAt).toLocaleTimeString(
                              'en-IN',
                              {hour: '2-digit', minute: '2-digit'}
                            )}`
                          : ''
                      }. Goods are loaded — ready to go.`
                    : job.loadConfirmed === 'no'
                    ? 'Client tapped No. Hold at pickup until the client confirms Yes.'
                    : 'As soon as the client taps Yes in the PortLug app, OK appears here automatically.'}
                </p>
              </div>
            </div>
          )}

          {/* Client Information Card */}
          <div className="bg-white border border-[#E4E4E0] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#111315]" />
                <h1 className="text-sm font-extrabold text-[#111315]">
                  Client details
                </h1>
              </div>
              {!job.clientRedacted && (
                <span className="text-[11px] font-semibold text-[#166534]">
                  Visible for active trip
                </span>
              )}
            </div>

            {job.clientRedacted ? (
              <p className="text-xs text-[#5C6066] leading-relaxed">
                This booking is {job.status}. For client privacy, contact details
                are hidden after a trip closes.
              </p>
            ) : (
              <div className="space-y-3">
                <div>
                  <div className="text-[11px] text-[#5C6066]">Client name</div>
                  <div className="text-base font-extrabold text-[#111315]">
                    {job.client.name || 'PortLug Client'}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E4E4E0]">
                  <div className="min-w-0">
                    <div className="text-[11px] text-[#5C6066]">Phone</div>
                    <div className="text-sm font-mono font-semibold text-[#111315] truncate">
                      {job.client.phone || 'Not added by client'}
                    </div>
                  </div>
                  {job.client.phone && (
                    <a
                      href={safeTelHref(job.client.phone)}
                      className="px-3.5 py-2 rounded-lg bg-[#F5B800] hover:bg-[#E0A800] text-[#111315] text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Call
                    </a>
                  )}
                </div>

                {job.client.email && (
                  <div className="flex items-center gap-2 pt-2 border-t border-[#E4E4E0] text-xs text-[#5C6066] min-w-0">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{job.client.email}</span>
                  </div>
                )}

                {(job.receiverName || job.receiverPhone) && (
                  <div className="pt-2 border-t border-[#E4E4E0] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] text-[#5C6066]">
                        Drop-off receiver
                      </div>
                      <div className="text-xs font-semibold text-[#111315] truncate">
                        {job.receiverName || 'Receiver'}{' '}
                        {job.receiverPhone ? `· ${job.receiverPhone}` : ''}
                      </div>
                    </div>
                    {job.receiverPhone && (
                      <a
                        href={safeTelHref(job.receiverPhone)}
                        className="px-3 py-1.5 rounded-lg border border-[#E4E4E0] hover:border-[#111315] text-xs font-semibold text-[#111315] inline-flex items-center gap-1 shrink-0"
                      >
                        <Phone className="w-3 h-3" />
                        Call
                      </a>
                    )}
                  </div>
                )}

                {job.notes && (
                  <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]">
                    <span className="font-bold">Pickup/drop note: </span>
                    {job.notes}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Route & Navigation Card */}
          <div className="bg-white border border-[#E4E4E0] rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-[#111315]">
              Route & navigation
            </h2>

            {job.pickup && (
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#5C6066]">
                    Pickup
                  </div>
                  <div className="text-sm font-bold text-[#111315] truncate">
                    {job.pickup.label}
                  </div>
                  <div className="text-xs text-[#5C6066]">
                    {job.pickup.address}
                  </div>
                </div>
                {pickupNav && !isClosed && (
                  <a
                    href={pickupNav}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1.5 rounded-lg border border-[#E4E4E0] hover:border-[#111315] text-[11px] font-semibold text-[#111315] inline-flex items-center gap-1 shrink-0"
                  >
                    <Navigation className="w-3 h-3" />
                    Map
                  </a>
                )}
              </div>
            )}

            {job.stop && (
              <div className="pt-2 border-t border-[#E4E4E0] min-w-0">
                <div className="text-[11px] font-semibold text-[#2563EB]">
                  Extra stop
                </div>
                <div className="text-sm font-bold text-[#111315] truncate">
                  {job.stop.label}
                </div>
                <div className="text-xs text-[#5C6066]">{job.stop.address}</div>
              </div>
            )}

            {job.drop && (
              <div className="pt-2 border-t border-[#E4E4E0] flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#DC2626]">
                    Drop-off
                  </div>
                  <div className="text-sm font-bold text-[#111315] truncate">
                    {job.drop.label}
                  </div>
                  <div className="text-xs text-[#5C6066]">
                    {job.drop.address}
                  </div>
                </div>
                {dropNav && !isClosed && (
                  <a
                    href={dropNav}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1.5 rounded-lg border border-[#E4E4E0] hover:border-[#111315] text-[11px] font-semibold text-[#111315] inline-flex items-center gap-1 shrink-0"
                  >
                    <Navigation className="w-3 h-3" />
                    Map
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Load, Fare & Actions */}
          <div className="bg-white border border-[#E4E4E0] rounded-2xl p-5 space-y-4">
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#5C6066] inline-flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5" />
                  Vehicle & load
                </span>
                <span className="font-semibold text-[#111315]">
                  {vehicle.shortName} · {luggageLabel}
                  {job.helperCount > 0
                    ? ` · ${job.helperCount} helper${job.helperCount > 1 ? 's' : ''}`
                    : ''}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5C6066]">Distance / time</span>
                <span className="font-mono font-semibold text-[#111315]">
                  {job.distanceKm.toFixed(1)} km · {formatDuration(job.durationMin)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5C6066]">Load confirmation</span>
                <span
                  className={`font-semibold inline-flex items-center gap-1 ${
                    job.loadConfirmed === 'yes'
                      ? 'text-[#166534]'
                      : 'text-[#B45309]'
                  }`}
                >
                  {job.loadConfirmed === 'yes' && (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  {job.loadConfirmed === 'yes'
                    ? 'OK'
                    : job.loadConfirmed === 'no'
                    ? 'Not yet'
                    : 'Waiting on client'}
                </span>
              </div>
              {job.goodsProtected && (
                <div className="flex justify-between">
                  <span className="text-[#5C6066] inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#111315]" />
                    Transit cover
                  </span>
                  <span className="font-semibold text-[#111315]">Active</span>
                </div>
              )}
              <div className="pt-2 border-t border-[#E4E4E0] flex justify-between text-sm font-extrabold">
                <span>
                  {job.paymentMethod === 'cash'
                    ? 'Collect cash/drop'
                    : job.paymentMethod === 'wallet'
                    ? 'Paid via wallet'
                    : 'UPI payment'}
                </span>
                <span className="font-mono tabular-nums text-[#111315]">
                  {formatCurrency(job.fareTotal)}
                </span>
              </div>
            </div>

            {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}
            {gpsError && (
              <p className="text-xs font-medium text-[#DC2626]">{gpsError}</p>
            )}

            {!isClosed && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleToggleGps}
                  className={`w-full h-11 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    isBroadcasting
                      ? 'bg-[#111315] border-[#111315] text-[#F5B800]'
                      : 'bg-[#F7F7F5] border-[#E4E4E0] hover:border-[#111315] text-[#111315]'
                  }`}
                >
                  {isBroadcasting ? (
                    <Radio className="w-4 h-4" />
                  ) : (
                    <LocateFixed className="w-4 h-4" />
                  )}
                  <span>
                    {isBroadcasting
                      ? 'Broadcasting live GPS to client'
                      : 'Start live GPS sharing'}
                  </span>
                </button>

                {nextStep && (
                  <button
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => void handleAdvanceStatus(nextStep.next)}
                    className="w-full h-11 rounded-xl bg-[#F5B800] hover:bg-[#E0A800] disabled:opacity-60 text-[#111315] text-xs font-extrabold transition-colors cursor-pointer"
                  >
                    {updatingStatus ? 'Updating…' : nextStep.label}
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Right: Live Map */}
        <section className="lg:col-span-7 h-[360px] lg:h-[calc(100vh-88px)] lg:sticky lg:top-[72px] rounded-2xl overflow-hidden border border-[#E4E4E0] bg-white">
          <LiveMapCanvas
            pickup={job.pickup}
            stop={job.stop}
            drop={job.drop}
            pickingTarget={null}
            onMapPick={() => {}}
            onLocateUser={() => {}}
            isLocating={false}
            onRouteComputed={setRouteSummary}
            onRouteError={() => {}}
            onRouteLoading={() => {}}
            routeSummary={routeSummary}
            activeTripStatus={job.status}
            driverPosition={livePos}
            driverVehicleLabel={`${vehicle.shortName}${
              job.driver.vehicleNumber ? ` · ${job.driver.vehicleNumber}` : ''
            }`}
            driverHeading={job.liveLocation?.heading ?? null}
            driverSpeedKmh={job.liveLocation?.speedKmh ?? null}
            locationUpdatedAt={job.liveLocation?.updatedAt ?? null}
            isLiveGps={Boolean(job.liveLocation)}
          />
        </section>
      </main>
    </div>
  );
}
