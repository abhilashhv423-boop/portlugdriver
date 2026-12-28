import {useState} from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Coins,
  CreditCard,
  Loader2,
  Package,
  Plus,
  ShieldCheck,
  Tag,
  Trash2,
  UserPlus,
  Wallet,
} from 'lucide-react';
import {
  EXTRA_STOP_FEE,
  LUGGAGE_CATEGORIES,
  MAX_COINS_PER_TRIP,
  PROTECTION_FEE,
  VEHICLES,
  calculateFare,
  formatCurrency,
  formatDuration,
  getVehicleById,
} from '../data/vehicles';
import {
  LatLngLiteral,
  LuggageCategory,
  PaymentMethod,
  PlacePoint,
  PowerPassPlan,
  RewardCoupon,
  RouteSummary,
  SavedAddress,
  VehicleCategory,
  VehicleId,
} from '../types';
import {PlaceSearchInput} from './PlaceSearchInput';
import {VehicleImage} from './VehicleImage';

interface BookingPanelProps {
  pickup: PlacePoint | null;
  stop: PlacePoint | null;
  drop: PlacePoint | null;
  onPickupChange: (place: PlacePoint | null) => void;
  onStopChange: (place: PlacePoint | null) => void;
  onDropChange: (place: PlacePoint | null) => void;
  onSwapLocations: () => void;
  hasStopField: boolean;
  onToggleStopField: (open: boolean) => void;
  pickingTarget: 'pickup' | 'stop' | 'drop' | null;
  onSetPickingTarget: (target: 'pickup' | 'stop' | 'drop' | null) => void;
  savedAddresses: SavedAddress[];
  biasCenter?: LatLngLiteral;
  routeSummary: RouteSummary | null;
  routeLoading: boolean;
  routeError: string | null;
  selectedVehicleId: VehicleId;
  onSelectVehicleId: (id: VehicleId) => void;
  activePassPlan: PowerPassPlan | null;
  appliedCoupon: RewardCoupon | null;
  onOpenRewards: () => void;
  coinBalance: number;
  useCoins: boolean;
  onToggleUseCoins: (next: boolean) => void;
  walletBalance: number;
  defaultPayment: PaymentMethod;
  onConfirmBooking: (payload: {
    scheduledFor: string | null;
    luggageCategory: LuggageCategory;
    helperCount: 0 | 1 | 2;
    goodsProtected: boolean;
    receiverName: string;
    receiverPhone: string;
    notes: string;
    paymentMethod: PaymentMethod;
    coinsUsed: number;
  }) => void;
}

const CATEGORY_TABS: Array<{id: VehicleCategory; label: string}> = [
  {id: 'all', label: 'All'},
  {id: 'express', label: 'Express'},
  {id: 'medium', label: 'Vans'},
  {id: 'lorry', label: 'Lorries'},
];

export function BookingPanel({
  pickup,
  stop,
  drop,
  onPickupChange,
  onStopChange,
  onDropChange,
  onSwapLocations,
  hasStopField,
  onToggleStopField,
  pickingTarget,
  onSetPickingTarget,
  savedAddresses,
  biasCenter,
  routeSummary,
  routeLoading,
  routeError,
  selectedVehicleId,
  onSelectVehicleId,
  activePassPlan,
  appliedCoupon,
  onOpenRewards,
  coinBalance,
  useCoins,
  onToggleUseCoins,
  walletBalance,
  defaultPayment,
  onConfirmBooking,
}: BookingPanelProps) {
  const [step, setStep] = useState<'route' | 'details'>('route');
  const [scheduleMode, setScheduleMode] = useState<'instant' | 'schedule'>(
    'instant'
  );
  const [scheduledFor, setScheduledFor] = useState('');
  const [vehicleCategory, setVehicleCategory] =
    useState<VehicleCategory>('all');
  const [luggageCategory, setLuggageCategory] =
    useState<LuggageCategory>('suitcases');
  const [helperCount, setHelperCount] = useState<0 | 1 | 2>(0);
  const [goodsProtected, setGoodsProtected] = useState(true);
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>(defaultPayment);
  const [validationError, setValidationError] = useState<string | null>(null);

  const selectedVehicle = getVehicleById(selectedVehicleId);
  const distanceKm = routeSummary
    ? Math.max(0.5, routeSummary.distanceMeters / 1000)
    : 0;
  const hasValidRoute = Boolean(pickup && drop && routeSummary);

  const visibleVehicles =
    vehicleCategory === 'all'
      ? VEHICLES
      : VEHICLES.filter((v) => v.category === vehicleCategory);

  const coinsToRedeem = useCoins
    ? Math.min(coinBalance, MAX_COINS_PER_TRIP)
    : 0;

  const activeFare = calculateFare(selectedVehicle, distanceKm, {
    hasStop: Boolean(stop),
    helperCount: selectedVehicle.id === 'cargo-bike' ? 0 : helperCount,
    goodsProtected,
    activePassPlan,
    appliedCoupon,
    coinsToRedeem,
  });

  const handleContinue = () => {
    setValidationError(null);
    if (!pickup || !drop) {
      setValidationError('Enter both pickup and drop-off locations first.');
      return;
    }
    if (!routeSummary) {
      setValidationError('Wait for the road route to finish calculating.');
      return;
    }
    if (scheduleMode === 'schedule' && !scheduledFor) {
      setValidationError('Choose a pickup date and time for scheduled haul.');
      return;
    }
    if (selectedVehicle.id === 'cargo-bike' && helperCount > 0) {
      setHelperCount(0);
    }
    setPaymentMethod(defaultPayment);
    setStep('details');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    if (receiverPhone.trim() && receiverPhone.replace(/\D/g, '').length < 8) {
      setValidationError('Enter a valid receiver phone number or leave blank.');
      return;
    }
    if (paymentMethod === 'wallet' && walletBalance < activeFare.total) {
      setValidationError(
        `Insufficient wallet balance (${formatCurrency(
          walletBalance
        )}). Pick UPI/Cash or add money in Profile → Payments.`
      );
      return;
    }
    onConfirmBooking({
      scheduledFor: scheduleMode === 'schedule' ? scheduledFor || null : null,
      luggageCategory,
      helperCount: selectedVehicle.id === 'cargo-bike' ? 0 : helperCount,
      goodsProtected,
      receiverName: receiverName.trim(),
      receiverPhone: receiverPhone.trim(),
      notes: notes.trim(),
      paymentMethod,
      coinsUsed: activeFare.coinsDiscount,
    });
  };

  if (step === 'details') {
    return (
      <form
        onSubmit={handleSubmit}
        className="flex flex-col h-full bg-white border-r border-[#E4E4E0]"
      >
        <div className="px-5 py-4 border-b border-[#E4E4E0] flex items-center gap-3">
          <button
            type="button"
            onClick={() => setStep('route')}
            className="w-9 h-9 rounded-lg border border-[#E4E4E0] flex items-center justify-center text-[#111315] hover:bg-[#F2F2EE] transition-colors cursor-pointer shrink-0"
            aria-label="Back to route and vehicle"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#111315] truncate">
              Parcel checkout
            </h2>
            <p className="text-xs text-[#5C6066] truncate">
              {selectedVehicle.name} · {distanceKm.toFixed(1)} km
              {routeSummary
                ? ` · ${formatDuration(routeSummary.durationMillis / 60000)}`
                : ''}
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto panel-scroll px-5 py-5 space-y-5">
          {/* Selected Vehicle Summary */}
          <div className="flex items-center gap-3 pb-4 border-b border-[#E4E4E0]">
            <VehicleImage
              src={selectedVehicle.image}
              alt={selectedVehicle.name}
              className="w-20 h-15 rounded-lg bg-[#F2F2EE] shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-[#111315]">
                {selectedVehicle.name}
              </div>
              <div className="text-xs text-[#5C6066] mt-0.5">
                Up to {selectedVehicle.maxWeightKg.toLocaleString('en-IN')} kg ·{' '}
                {selectedVehicle.dimensionsFt}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-base font-bold font-mono tabular-nums text-[#111315]">
                {formatCurrency(activeFare.total)}
              </div>
              <div className="text-[11px] text-[#5C6066]">Payable</div>
            </div>
          </div>

          {/* Luggage type */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Package className="w-4 h-4 text-[#5C6066]" />
              <span className="text-xs font-semibold text-[#111315]">
                What are you moving?
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {LUGGAGE_CATEGORIES.map((item) => {
                const active = luggageCategory === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLuggageCategory(item.id)}
                    className={`text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#111315] bg-[#111315] text-white'
                        : 'border-[#E4E4E0] bg-white text-[#111315] hover:border-[#C7C7C0]'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">
                      {item.label}
                    </div>
                    <div
                      className={`text-[11px] truncate mt-0.5 ${
                        active ? 'text-[#D4D4CE]' : 'text-[#5C6066]'
                      }`}
                    >
                      {item.hint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Loading helpers */}
          {selectedVehicle.id !== 'cargo-bike' && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#5C6066]" />
                  <span className="text-xs font-semibold text-[#111315]">
                    Loading & unloading help
                  </span>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-[#5C6066]">
                  +{formatCurrency(selectedVehicle.helperFeePerPerson)} / helper
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([0, 1, 2] as const).map((count) => {
                  const active = helperCount === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setHelperCount(count)}
                      className={`h-9 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-[#111315] bg-[#F5B800] text-[#111315]'
                          : 'border-[#E4E4E0] bg-white text-[#5C6066] hover:text-[#111315]'
                      }`}
                    >
                      {count === 0
                        ? 'None'
                        : count === 1
                        ? '1 Helper'
                        : '2 Helpers'}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Goods Protection */}
          <button
            type="button"
            onClick={() => setGoodsProtected((p) => !p)}
            className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors flex items-start gap-3 cursor-pointer ${
              goodsProtected
                ? 'border-[#111315] bg-[#F7F7F5]'
                : 'border-[#E4E4E0] bg-white hover:border-[#C7C7C0]'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-[#111315] mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#111315]">
                  Transit luggage cover
                </span>
                <span className="text-xs font-mono tabular-nums font-semibold text-[#111315]">
                  +{formatCurrency(PROTECTION_FEE)}
                </span>
              </div>
              <p className="text-[11px] text-[#5C6066] mt-0.5">
                Up to ₹10,000 claim protection in Profile → Claims.
              </p>
            </div>
            <div
              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 mt-0.5 ${
                goodsProtected
                  ? 'bg-[#111315] border-[#111315] text-white'
                  : 'border-[#C7C7C0] bg-white'
              }`}
            >
              {goodsProtected && <Check className="w-3 h-3" />}
            </div>
          </button>

          {/* Offers & PortLug Coins */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={onOpenRewards}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4E4E0] hover:border-[#111315] flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 font-semibold text-[#111315]">
                <Tag className="w-3.5 h-3.5 text-[#5C6066]" />
                {appliedCoupon
                  ? `Coupon ${appliedCoupon.code} applied`
                  : 'Apply reward coupon'}
              </span>
              <span className="font-mono font-semibold text-[#166534]">
                {activeFare.couponDiscount > 0
                  ? `-${formatCurrency(activeFare.couponDiscount)}`
                  : 'View'}
              </span>
            </button>

            {coinBalance > 0 && (
              <button
                type="button"
                onClick={() => onToggleUseCoins(!useCoins)}
                className={`w-full px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                  useCoins
                    ? 'border-[#111315] bg-[#FFFBEB]'
                    : 'border-[#E4E4E0] hover:border-[#111315]'
                }`}
              >
                <span className="flex items-center gap-2 font-semibold text-[#111315]">
                  <Coins className="w-3.5 h-3.5 text-[#B45309]" />
                  Use PortLug Coins ({coinBalance} available)
                </span>
                <span className="font-mono font-semibold text-[#166534]">
                  {useCoins && activeFare.coinsDiscount > 0
                    ? `-${formatCurrency(activeFare.coinsDiscount)}`
                    : 'Off'}
                </span>
              </button>
            )}
          </div>

          {/* Payment Method */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <CreditCard className="w-4 h-4 text-[#5C6066]" />
              <span className="text-xs font-semibold text-[#111315]">
                Payment method
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {id: 'wallet', label: 'Wallet', icon: Wallet},
                  {id: 'upi', label: 'UPI', icon: CreditCard},
                  {id: 'cash', label: 'Cash/Drop', icon: Package},
                ] as const
              ).map(({id, label}) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id)}
                  className={`h-9 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    paymentMethod === id
                      ? 'border-[#111315] bg-[#111315] text-white'
                      : 'border-[#E4E4E0] text-[#5C6066] hover:text-[#111315]'
                  }`}
                >
                  {label}
                  {id === 'wallet' ? ` (${formatCurrency(walletBalance)})` : ''}
                </button>
              ))}
            </div>
          </div>

          {/* Receiver Details */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-[#111315]">
              Receiver details (optional)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Receiver name"
                value={receiverName}
                onChange={(e) => setReceiverName(e.target.value)}
                className="h-9 px-3 rounded-lg border border-[#E4E4E0] text-xs text-[#111315] placeholder:text-[#9CA0A6] focus:outline-none focus:border-[#111315]"
              />
              <input
                type="tel"
                placeholder="Phone number"
                value={receiverPhone}
                onChange={(e) => setReceiverPhone(e.target.value)}
                className="h-9 px-3 rounded-lg border border-[#E4E4E0] text-xs font-mono text-[#111315] placeholder:text-[#9CA0A6] focus:outline-none focus:border-[#111315]"
              />
            </div>
            <input
              type="text"
              placeholder="Gate number, floor, elevator or fragile note"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[#E4E4E0] text-xs text-[#111315] placeholder:text-[#9CA0A6] focus:outline-none focus:border-[#111315]"
            />
          </div>

          {/* Transparent Fare Breakdown */}
          <div className="pt-3 border-t border-[#E4E4E0] space-y-1.5 text-xs">
            <div className="flex justify-between text-[#5C6066]">
              <span>Base fare (includes {selectedVehicle.includedKm} km)</span>
              <span className="font-mono tabular-nums text-[#111315]">
                {formatCurrency(activeFare.baseFare)}
              </span>
            </div>
            <div className="flex justify-between text-[#5C6066]">
              <span>
                Distance charge (
                {Math.max(0, distanceKm - selectedVehicle.includedKm).toFixed(1)}{' '}
                km × ₹{selectedVehicle.perKmRate})
              </span>
              <span className="font-mono tabular-nums text-[#111315]">
                {formatCurrency(activeFare.distanceCharge)}
              </span>
            </div>
            {Boolean(stop) && (
              <div className="flex justify-between text-[#5C6066]">
                <span>Extra drop stop</span>
                <span className="font-mono tabular-nums text-[#111315]">
                  {activeFare.stopCharge === 0
                    ? 'Waived (Pass)'
                    : formatCurrency(activeFare.stopCharge)}
                </span>
              </div>
            )}
            {activeFare.helperCharge > 0 && (
              <div className="flex justify-between text-[#5C6066]">
                <span>Loading help ({helperCount})</span>
                <span className="font-mono tabular-nums text-[#111315]">
                  {formatCurrency(activeFare.helperCharge)}
                </span>
              </div>
            )}
            {activeFare.protectionCharge > 0 && (
              <div className="flex justify-between text-[#5C6066]">
                <span>Transit luggage cover</span>
                <span className="font-mono tabular-nums text-[#111315]">
                  {formatCurrency(activeFare.protectionCharge)}
                </span>
              </div>
            )}
            {activeFare.passDiscount > 0 && (
              <div className="flex justify-between text-[#166534] font-medium">
                <span>
                  PowerPass discount
                  {activePassPlan
                    ? ` (${activePassPlan.distanceDiscountPct}%${
                        activePassPlan.discountScope === 'ride'
                          ? ' off ride'
                          : ''
                      })`
                    : ''}
                </span>
                <span className="font-mono tabular-nums">
                  -{formatCurrency(activeFare.passDiscount)}
                </span>
              </div>
            )}
            {activeFare.couponDiscount > 0 && appliedCoupon && (
              <div className="flex justify-between text-[#166534] font-medium">
                <span>Coupon ({appliedCoupon.code})</span>
                <span className="font-mono tabular-nums">
                  -{formatCurrency(activeFare.couponDiscount)}
                </span>
              </div>
            )}
            {activeFare.coinsDiscount > 0 && (
              <div className="flex justify-between text-[#166534] font-medium">
                <span>PortLug Coins redeemed</span>
                <span className="font-mono tabular-nums">
                  -{formatCurrency(activeFare.coinsDiscount)}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-[#E4E4E0] flex justify-between text-sm font-bold text-[#111315]">
              <span>Total payable</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(activeFare.total)}
              </span>
            </div>
          </div>

          {validationError && (
            <p className="text-xs font-medium text-[#DC2626]">
              {validationError}
            </p>
          )}
        </div>

        <div className="p-4 border-t border-[#E4E4E0] bg-white">
          <button
            type="submit"
            className="w-full h-12 rounded-xl bg-[#F5B800] hover:bg-[#E0A800] text-[#111315] text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span>
              Confirm {selectedVehicle.shortName} ·{' '}
              <span className="font-mono tabular-nums">
                {formatCurrency(activeFare.total)}
              </span>
            </span>
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-col h-full bg-white border-r border-[#E4E4E0]">
      <div className="px-5 pt-5 pb-4 border-b border-[#E4E4E0]">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-[#111315]">
              Where to where?
            </h1>
            <p className="text-xs text-[#5C6066]">
              Enter pickup & drop to dispatch a parcel vehicle
            </p>
          </div>
          <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F2F2EE] shrink-0">
            <button
              type="button"
              onClick={() => setScheduleMode('instant')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1 ${
                scheduleMode === 'instant'
                  ? 'bg-white text-[#111315] shadow-sm'
                  : 'text-[#5C6066] hover:text-[#111315]'
              }`}
            >
              <Clock className="w-3 h-3" />
              Now
            </button>
            <button
              type="button"
              onClick={() => setScheduleMode('schedule')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1 ${
                scheduleMode === 'schedule'
                  ? 'bg-white text-[#111315] shadow-sm'
                  : 'text-[#5C6066] hover:text-[#111315]'
              }`}
            >
              <Calendar className="w-3 h-3" />
              Later
            </button>
          </div>
        </div>

        {scheduleMode === 'schedule' && (
          <div className="mb-3">
            <label
              htmlFor="schedule-input"
              className="block text-[11px] font-semibold text-[#5C6066] mb-1"
            >
              Pickup date & time
            </label>
            <input
              id="schedule-input"
              type="datetime-local"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E4E4E0] text-xs font-medium text-[#111315] focus:outline-none focus:border-[#111315]"
            />
          </div>
        )}

        <div className="space-y-2.5">
          <PlaceSearchInput
            id="pickup-location"
            label="From (Pickup)"
            placeholder="Where should we pick up?"
            markerKind="pickup"
            value={pickup}
            onChange={onPickupChange}
            onRequestMapPick={() =>
              onSetPickingTarget(pickingTarget === 'pickup' ? null : 'pickup')
            }
            isPickingOnMap={pickingTarget === 'pickup'}
            savedAddresses={savedAddresses}
            biasCenter={biasCenter}
          />

          {hasStopField && (
            <PlaceSearchInput
              id="stop-location"
              label={
                activePassPlan?.waiveStopFee
                  ? 'Extra stop (Free with PowerPass)'
                  : `Extra stop (+${formatCurrency(EXTRA_STOP_FEE)})`
              }
              placeholder="Optional mid-route pickup or drop"
              markerKind="stop"
              value={stop}
              onChange={onStopChange}
              onRequestMapPick={() =>
                onSetPickingTarget(pickingTarget === 'stop' ? null : 'stop')
              }
              isPickingOnMap={pickingTarget === 'stop'}
              savedAddresses={savedAddresses}
              biasCenter={pickup?.location ?? biasCenter}
              rightAction={
                <button
                  type="button"
                  onClick={() => {
                    onStopChange(null);
                    onToggleStopField(false);
                    if (pickingTarget === 'stop') onSetPickingTarget(null);
                  }}
                  className="text-[11px] font-medium text-[#DC2626] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Remove
                </button>
              }
            />
          )}

          <PlaceSearchInput
            id="drop-location"
            label="To (Drop-off)"
            placeholder="Where is the parcel going?"
            markerKind="drop"
            value={drop}
            onChange={onDropChange}
            onRequestMapPick={() =>
              onSetPickingTarget(pickingTarget === 'drop' ? null : 'drop')
            }
            isPickingOnMap={pickingTarget === 'drop'}
            savedAddresses={savedAddresses}
            biasCenter={pickup?.location ?? biasCenter}
          />

          <div className="flex items-center justify-between pt-1">
            {!hasStopField ? (
              <button
                type="button"
                onClick={() => onToggleStopField(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#5C6066] hover:text-[#111315] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add extra stop
              </button>
            ) : (
              <span className="text-[11px] text-[#5C6066]">
                Multi-stop route active
              </span>
            )}

            <button
              type="button"
              onClick={onSwapLocations}
              disabled={!pickup && !drop}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#5C6066] hover:text-[#111315] transition-colors cursor-pointer disabled:opacity-40"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              Swap
            </button>
          </div>
        </div>

        {(activePassPlan || appliedCoupon) && (
          <div className="mt-3 text-[11px] font-medium text-[#166534]">
            {[
              activePassPlan ? `${activePassPlan.name} active` : null,
              appliedCoupon ? `Coupon ${appliedCoupon.code} applied` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </div>
        )}

        {routeLoading && (
          <div className="mt-3 flex items-center gap-2 text-xs text-[#5C6066]">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Calculating road route & exact fares…
          </div>
        )}
        {routeError && (
          <p className="mt-3 text-xs text-[#DC2626]">{routeError}</p>
        )}
      </div>

      {/* Vehicle Selection */}
      <div className="flex-1 overflow-y-auto panel-scroll px-5 py-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-xs font-bold text-[#111315]">Choose vehicle</h2>
          <div className="flex items-center gap-1 p-0.5 bg-[#F2F2EE] rounded-lg">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setVehicleCategory(tab.id)}
                className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  vehicleCategory === tab.id
                    ? 'bg-white text-[#111315] shadow-sm'
                    : 'text-[#5C6066] hover:text-[#111315]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          {visibleVehicles.map((vehicle) => {
            const isSelected = vehicle.id === selectedVehicleId;
            const estimate = calculateFare(
              vehicle,
              hasValidRoute ? distanceKm : vehicle.includedKm,
              {
                hasStop: Boolean(stop),
                helperCount: 0,
                goodsProtected: false,
                activePassPlan,
                appliedCoupon,
                coinsToRedeem: 0,
              }
            );
            return (
              <button
                key={vehicle.id}
                type="button"
                onClick={() => onSelectVehicleId(vehicle.id)}
                className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center gap-3 cursor-pointer ${
                  isSelected
                    ? 'border-[#111315] bg-[#F5B800]/12 ring-1 ring-[#111315]'
                    : 'border-[#E4E4E0] bg-white hover:border-[#C7C7C0]'
                }`}
              >
                <VehicleImage
                  src={vehicle.image}
                  alt={vehicle.name}
                  className="w-20 h-15 rounded-lg bg-[#F2F2EE] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#111315] truncate">
                      {vehicle.name}
                    </span>
                    <span className="text-sm font-bold font-mono tabular-nums text-[#111315] shrink-0">
                      {hasValidRoute
                        ? formatCurrency(estimate.total)
                        : `From ${formatCurrency(vehicle.baseFare)}`}
                    </span>
                  </div>
                  <div className="text-xs text-[#5C6066] mt-0.5 truncate">
                    Up to {vehicle.maxWeightKg.toLocaleString('en-IN')} kg ·{' '}
                    {vehicle.etaMinBase} min away
                  </div>
                  <div className="text-[11px] text-[#7A7E85] mt-0.5 truncate">
                    {vehicle.dimensionsFt} · {vehicle.volumeLabel}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {!hasValidRoute && (
          <p className="mt-4 text-xs text-[#5C6066] leading-relaxed">
            Set both pickup and drop-off locations using search or by clicking
            directly on the map to unlock exact distance-based fares.
          </p>
        )}

        {validationError && (
          <p className="mt-3 text-xs font-medium text-[#DC2626]">
            {validationError}
          </p>
        )}
      </div>

      {/* Bottom Sticky CTA inside panel */}
      <div className="p-4 border-t border-[#E4E4E0] bg-white">
        <button
          type="button"
          onClick={handleContinue}
          disabled={!pickup || !drop || routeLoading}
          className="w-full h-12 rounded-xl bg-[#F5B800] hover:bg-[#E0A800] disabled:bg-[#E4E4E0] disabled:text-[#8C9096] text-[#111315] text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          <span>
            {hasValidRoute
              ? `Continue with ${selectedVehicle.shortName}`
              : 'Enter pickup & drop to continue'}
          </span>
          {hasValidRoute && <ChevronRight className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}
