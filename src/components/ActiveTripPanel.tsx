import {useState} from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FastForward,
  LocateFixed,
  Phone,
  Radio,
  RefreshCw,
  ShieldCheck,
  Star,
  User,
  X,
  XCircle,
} from 'lucide-react';
import {
  LUGGAGE_CATEGORIES,
  formatCurrency,
  formatDuration,
  getVehicleById,
} from '../data/vehicles';
import {TripBooking, TripStatus, UserProfile} from '../types';
import {VehicleImage} from './VehicleImage';

interface ActiveTripPanelProps {
  trip: TripBooking;
  clientProfile: UserProfile;
  onAdvanceStatus: () => void;
  onConfirmLoadFilled: (filled: boolean) => void;
  onCancelTrip: () => void;
  onBookAnother: () => void;
  onCopyTrackingLink: () => Promise<string | null>;
  onCopyDriverLink: () => Promise<string | null>;
  onRotateDriverLink: () => Promise<string | null>;
  onOpenSettings: () => void;
  isBroadcastingGps: boolean;
  gpsBroadcastError: string | null;
  onToggleBroadcastGps: () => void;
}

const STEPS: Array<{status: TripStatus; label: string; caption: string}> = [
  {
    status: 'matching',
    label: 'Finding nearest partner',
    caption: 'Sending load details to verified drivers nearby',
  },
  {
    status: 'en_route_pickup',
    label: 'Driver on the way to pickup',
    caption: 'Partner is heading to your pickup pin',
  },
  {
    status: 'arrived_pickup',
    label: 'Waiting for load confirmation',
    caption: 'Confirm below whether your luggage or cargo is filled',
  },
  {
    status: 'in_transit',
    label: 'Goods in transit',
    caption: 'Tracking live route toward drop-off',
  },
  {
    status: 'completed',
    label: 'Delivered safely',
    caption: 'Trip finished and receipt saved to history',
  },
];

function getStepIndex(status: TripStatus): number {
  const idx = STEPS.findIndex((s) => s.status === status);
  return idx === -1 ? 0 : idx;
}

export function ActiveTripPanel({
  trip,
  clientProfile,
  onAdvanceStatus,
  onConfirmLoadFilled,
  onCancelTrip,
  onBookAnother,
  onCopyTrackingLink,
  onCopyDriverLink,
  onRotateDriverLink,
  onOpenSettings,
  isBroadcastingGps,
  gpsBroadcastError,
  onToggleBroadcastGps,
}: ActiveTripPanelProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copying, setCopying] = useState(false);
  const [copiedDriverLink, setCopiedDriverLink] = useState(false);
  const [driverLinkBusy, setDriverLinkBusy] = useState(false);

  const vehicle = getVehicleById(trip.vehicleId);
  const currentIdx = getStepIndex(trip.status);
  const isCompleted = trip.status === 'completed';
  const isCancelled = trip.status === 'cancelled';
  const luggageLabel =
    LUGGAGE_CATEGORIES.find((c) => c.id === trip.luggageCategory)?.label ??
    'Luggage';

  const showFillPrompt =
    !isCompleted && !isCancelled && trip.loadConfirmed !== 'yes';

  const handleCopyLink = async () => {
    setCopying(true);
    try {
      const url = await onCopyTrackingLink();
      if (url) {
        await navigator.clipboard?.writeText(url).catch(() => {});
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 3000);
      }
    } finally {
      setCopying(false);
    }
  };

  const handleCopyDriver = async () => {
    setDriverLinkBusy(true);
    try {
      const url = await onCopyDriverLink();
      if (url) {
        await navigator.clipboard?.writeText(url).catch(() => {});
        setCopiedDriverLink(true);
        window.setTimeout(() => setCopiedDriverLink(false), 3000);
      }
    } finally {
      setDriverLinkBusy(false);
    }
  };

  const handleRotateDriver = async () => {
    setDriverLinkBusy(true);
    try {
      const url = await onRotateDriverLink();
      if (url) {
        await navigator.clipboard?.writeText(url).catch(() => {});
        setCopiedDriverLink(true);
        window.setTimeout(() => setCopiedDriverLink(false), 3000);
      }
    } finally {
      setDriverLinkBusy(false);
    }
  };

  const liveLoc = trip.liveLocation;

  return (
    <div className="flex flex-col h-full bg-white border-r border-[#E4E4E0]">
      <div className="px-5 py-4 border-b border-[#E4E4E0]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono tabular-nums text-[#5C6066]">
              Booking {trip.id}
            </p>
            <h2 className="text-lg font-extrabold text-[#111315] mt-0.5">
              {isCancelled
                ? 'Booking cancelled'
                : STEPS[currentIdx]?.label ?? 'Trip active'}
            </h2>
          </div>
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 ${
              isCompleted
                ? 'bg-[#DCFCE7] text-[#166534]'
                : isCancelled
                ? 'bg-[#FEE2E2] text-[#991B1B]'
                : 'bg-[#F5B800]/25 text-[#111315]'
            }`}
          >
            {isCompleted
              ? 'Delivered'
              : isCancelled
              ? 'Cancelled'
              : trip.status === 'matching'
              ? 'Matching'
              : trip.status === 'en_route_pickup'
              ? 'En route'
              : trip.status === 'arrived_pickup'
              ? 'At pickup'
              : 'In transit'}
          </span>
        </div>
        {!isCancelled && (
          <p className="text-xs text-[#5C6066] mt-1">
            {STEPS[currentIdx]?.caption}
          </p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto panel-scroll px-5 py-5 space-y-5">
        {/* Progress bar */}
        {!isCancelled && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-5 gap-1.5">
              {STEPS.map((step, index) => (
                <div
                  key={step.status}
                  className={`h-1.5 rounded-full transition-colors ${
                    index <= currentIdx ? 'bg-[#111315]' : 'bg-[#E4E4E0]'
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        {/* Load Filled Confirmation */}
        {showFillPrompt && (
          <div className="p-4 rounded-xl bg-[#F5B800]/15 border border-[#F5B800]/60 space-y-3">
            <div>
              <div className="text-sm font-extrabold text-[#111315]">
                Is it filled?
              </div>
              <p className="text-xs text-[#5C6066] mt-0.5 leading-relaxed">
                Confirm once your luggage or cargo is loaded into the{' '}
                {vehicle.shortName} to start delivery.
              </p>
            </div>

            {trip.loadConfirmed === 'no' && (
              <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-white border border-[#E4E4E0] text-xs text-[#92400E]">
                <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#B45309]" />
                <span>
                  Marked as not filled yet. Driver is waiting — tap{' '}
                  <strong>Yes</strong> when loading is done.
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onConfirmLoadFilled(true)}
                className="h-10 rounded-xl bg-[#111315] hover:bg-[#23262B] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Check className="w-4 h-4 text-[#F5B800]" />
                <span>Yes, it&apos;s filled</span>
              </button>
              <button
                type="button"
                onClick={() => onConfirmLoadFilled(false)}
                className={`h-10 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  trip.loadConfirmed === 'no'
                    ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
                    : 'border-[#111315]/25 bg-white hover:border-[#111315] text-[#111315]'
                }`}
              >
                <X className="w-4 h-4" />
                <span>No, not yet</span>
              </button>
            </div>
          </div>
        )}

        {!isCancelled && trip.loadConfirmed === 'yes' && (
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#DCFCE7]/70 border border-[#86EFAC] text-xs font-semibold text-[#166534]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              OK sent to driver — load confirmed as filled
              {trip.loadConfirmedAt
                ? ` · ${new Date(trip.loadConfirmedAt).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : ''}
            </span>
          </div>
        )}

        {/* Live Vehicle Location Monitor */}
        {!isCompleted && !isCancelled && (
          <div className="p-4 rounded-xl border border-[#E4E4E0] bg-[#F7F7F5] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radio
                  className={`w-4 h-4 ${
                    liveLoc ? 'text-[#166534]' : 'text-[#B45309]'
                  }`}
                />
                <span className="text-xs font-extrabold text-[#111315]">
                  Live vehicle tracking
                </span>
              </div>
              <span
                className={`text-[11px] font-semibold ${
                  liveLoc ? 'text-[#166534]' : 'text-[#5C6066]'
                }`}
              >
                {liveLoc ? 'GPS live' : 'Awaiting GPS'}
              </span>
            </div>

            {liveLoc ? (
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-white border border-[#E4E4E0] rounded-lg px-2.5 py-1.5">
                  <div className="text-[#5C6066]">Coordinates</div>
                  <div className="font-mono font-semibold text-[#111315] mt-0.5 truncate">
                    {liveLoc.lat.toFixed(4)}, {liveLoc.lng.toFixed(4)}
                  </div>
                </div>
                <div className="bg-white border border-[#E4E4E0] rounded-lg px-2.5 py-1.5">
                  <div className="text-[#5C6066]">Speed / Updated</div>
                  <div className="font-mono font-semibold text-[#111315] mt-0.5 truncate">
                    {typeof liveLoc.speedKmh === 'number'
                      ? `${Math.round(liveLoc.speedKmh)} km/h · `
                      : ''}
                    {new Date(liveLoc.updatedAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-[#5C6066] leading-relaxed">
                Share the phone link below to monitor the goods live, or start
                broadcasting GPS from this phone to push real-time coordinates.
              </p>
            )}

            {gpsBroadcastError && (
              <p className="text-[11px] font-medium text-[#DC2626]">
                {gpsBroadcastError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={copying}
                onClick={() => void handleCopyLink()}
                className="h-9 px-3 rounded-lg bg-white border border-[#E4E4E0] hover:border-[#111315] text-xs font-semibold text-[#111315] flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>
                  {copiedLink ? 'Link copied' : 'Share phone link'}
                </span>
              </button>
              <button
                type="button"
                onClick={onToggleBroadcastGps}
                className={`h-9 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  isBroadcastingGps
                    ? 'bg-[#111315] border-[#111315] text-[#F5B800]'
                    : 'bg-white border-[#E4E4E0] hover:border-[#111315] text-[#111315]'
                }`}
              >
                <LocateFixed className="w-3.5 h-3.5" />
                <span>
                  {isBroadcastingGps ? 'Stop sharing GPS' : 'Share live GPS'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Driver & Vehicle */}
        {!isCancelled && trip.status !== 'matching' && (
          <div className="p-3.5 rounded-xl border border-[#E4E4E0] flex items-center gap-3.5">
            <VehicleImage
              src={vehicle.image}
              alt={vehicle.name}
              className="w-20 h-15 rounded-lg bg-[#F2F2EE] shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#111315] truncate">
                  {trip.driver.name}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums font-semibold text-[#111315] shrink-0">
                  <Star className="w-3.5 h-3.5 fill-[#F5B800] text-[#F5B800]" />
                  {trip.driver.rating}
                </span>
              </div>
              <div className="text-xs font-mono font-medium text-[#111315] mt-0.5">
                {trip.driver.vehicleNumber}
              </div>
              <div className="text-[11px] text-[#5C6066] mt-0.5 truncate">
                {vehicle.name} · {trip.driver.tripsCount} trips
              </div>
            </div>
          </div>
        )}

        {trip.status !== 'matching' && !isCancelled && !isCompleted && (
          <div className="flex items-center justify-between text-xs text-[#5C6066] px-1">
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5" />
              Partner contact (preview): {trip.driver.phone}
            </span>
          </div>
        )}

        {/* Client Info Shared with Assigned Driver */}
        {!isCancelled && !isCompleted && (
          <div className="p-4 rounded-xl border border-[#E4E4E0] bg-white space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#111315]" />
                <span className="text-xs font-extrabold text-[#111315]">
                  Shared with your driver
                </span>
              </div>
              <span className="text-[11px] font-semibold text-[#166534]">
                Private link
              </span>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#5C6066]">Your name</span>
                <span className="font-semibold text-[#111315] truncate">
                  {clientProfile.name}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5C6066]">Your phone</span>
                {clientProfile.phone ? (
                  <span className="font-mono font-semibold text-[#111315]">
                    {clientProfile.phone}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="font-semibold text-[#B45309] underline cursor-pointer"
                  >
                    Add in Settings
                  </button>
                )}
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5C6066]">Email</span>
                <span className="font-medium text-[#111315] truncate">
                  {clientProfile.email}
                </span>
              </div>
              {(trip.receiverName || trip.receiverPhone) && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#5C6066]">Receiver</span>
                  <span className="font-medium text-[#111315] truncate">
                    {trip.receiverName || 'Receiver'}
                    {trip.receiverPhone ? ` · ${trip.receiverPhone}` : ''}
                  </span>
                </div>
              )}
              {trip.notes && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#5C6066] shrink-0">Note</span>
                  <span className="text-[#111315] text-right truncate">
                    {trip.notes}
                  </span>
                </div>
              )}
            </div>

            <p className="text-[11px] text-[#5C6066] leading-relaxed">
              Only the driver with this private job link can see your contact
              details, and they are automatically hidden once delivered.
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={driverLinkBusy}
                onClick={() => void handleCopyDriver()}
                className="flex-1 h-9 px-3 rounded-lg bg-[#111315] hover:bg-[#23262B] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Copy className="w-3.5 h-3.5 text-[#F5B800]" />
                <span>
                  {copiedDriverLink ? 'Driver link copied' : 'Share driver link'}
                </span>
              </button>
              <button
                type="button"
                disabled={driverLinkBusy}
                onClick={() => void handleRotateDriver()}
                title="Revoke previous driver link and generate a new one"
                className="h-9 px-2.5 rounded-lg border border-[#E4E4E0] hover:border-[#111315] text-[#5C6066] hover:text-[#111315] transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Route summary */}
        <div className="pt-4 border-t border-[#E4E4E0] space-y-3">
          <div className="flex items-start gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-[#111315] ring-4 ring-[#F5B800]/30 mt-1.5 shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#5C6066]">
                Pickup
              </div>
              <div className="text-sm font-semibold text-[#111315] truncate">
                {trip.pickup.label}
              </div>
              <div className="text-xs text-[#5C6066] truncate">
                {trip.pickup.address}
              </div>
            </div>
          </div>

          {trip.stop && (
            <div className="flex items-start gap-3">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#2563EB] mt-1.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#5C6066]">
                  Extra stop
                </div>
                <div className="text-sm font-semibold text-[#111315] truncate">
                  {trip.stop.label}
                </div>
              </div>
            </div>
          )}

          <div className="flex items-start gap-3">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#DC2626] mt-1.5 shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#5C6066]">
                Drop-off
              </div>
              <div className="text-sm font-semibold text-[#111315] truncate">
                {trip.drop.label}
              </div>
              <div className="text-xs text-[#5C6066] truncate">
                {trip.drop.address}
              </div>
            </div>
          </div>
        </div>

        {/* Load metadata */}
        <div className="pt-4 border-t border-[#E4E4E0] space-y-2 text-xs">
          <div className="flex justify-between text-[#5C6066]">
            <span>Load details</span>
            <span className="font-medium text-[#111315]">
              {luggageLabel}
              {trip.helperCount > 0
                ? ` · ${trip.helperCount} helper${trip.helperCount > 1 ? 's' : ''}`
                : ''}
            </span>
          </div>
          <div className="flex justify-between text-[#5C6066]">
            <span>Distance · est. transit</span>
            <span className="font-mono tabular-nums text-[#111315]">
              {trip.distanceKm.toFixed(1)} km · {formatDuration(trip.durationMin)}
            </span>
          </div>
          {trip.goodsProtected && (
            <div className="flex justify-between text-[#5C6066]">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#111315]" />
                Transit luggage cover
              </span>
              <span className="font-medium text-[#111315]">Active</span>
            </div>
          )}
          <div className="flex justify-between text-[#5C6066]">
            <span>Payment method</span>
            <span className="font-medium text-[#111315] uppercase">
              {trip.paymentMethod === 'wallet'
                ? 'Wallet'
                : trip.paymentMethod === 'upi'
                ? 'UPI'
                : 'Cash / Drop'}
            </span>
          </div>
          {trip.fare.passDiscount > 0 && (
            <div className="flex justify-between text-[#166534] font-medium">
              <span>PowerPass savings</span>
              <span className="font-mono tabular-nums">
                -{formatCurrency(trip.fare.passDiscount)}
              </span>
            </div>
          )}
          {trip.fare.couponDiscount > 0 && (
            <div className="flex justify-between text-[#166534] font-medium">
              <span>Coupon ({trip.appliedCouponCode})</span>
              <span className="font-mono tabular-nums">
                -{formatCurrency(trip.fare.couponDiscount)}
              </span>
            </div>
          )}
          {trip.fare.coinsDiscount > 0 && (
            <div className="flex justify-between text-[#166534] font-medium">
              <span>PortLug Coins redeemed</span>
              <span className="font-mono tabular-nums">
                -{formatCurrency(trip.fare.coinsDiscount)}
              </span>
            </div>
          )}
          <div className="pt-2 border-t border-[#E4E4E0] flex justify-between text-sm font-bold text-[#111315]">
            <span>Total fare</span>
            <span className="font-mono tabular-nums">
              {formatCurrency(trip.fare.total)}
            </span>
          </div>
        </div>

        {isCompleted && (
          <div className="p-3.5 rounded-xl bg-[#DCFCE7]/60 border border-[#86EFAC] flex items-center gap-2.5 text-xs font-medium text-[#166534]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Delivery complete. This trip is saved in your history.</span>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-[#E4E4E0] bg-white space-y-2">
        {!isCompleted && !isCancelled ? (
          <>
            <button
              type="button"
              onClick={() => {
                if (trip.status === 'arrived_pickup') {
                  onConfirmLoadFilled(true);
                } else {
                  onAdvanceStatus();
                }
              }}
              className="w-full h-11 rounded-xl bg-[#111315] hover:bg-[#23262B] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5 text-[#F5B800]" />
              <span>
                {trip.status === 'matching'
                  ? 'Simulate driver assigned'
                  : trip.status === 'en_route_pickup'
                  ? 'Simulate arrived at pickup'
                  : trip.status === 'arrived_pickup'
                  ? 'Confirm filled & start transit'
                  : 'Complete delivery'}
              </span>
            </button>
            {(trip.status === 'matching' ||
              trip.status === 'en_route_pickup' ||
              trip.status === 'arrived_pickup') && (
              <button
                type="button"
                onClick={onCancelTrip}
                className="w-full h-10 rounded-xl border border-[#E4E4E0] hover:bg-[#FEE2E2]/40 hover:border-[#FCA5A5] text-[#DC2626] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                Cancel booking
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={onBookAnother}
            className="w-full h-12 rounded-xl bg-[#F5B800] hover:bg-[#E0A800] text-[#111315] text-sm font-bold transition-colors cursor-pointer"
          >
            Book another vehicle
          </button>
        )}
      </div>
    </div>
  );
}
