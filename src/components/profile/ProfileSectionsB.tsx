import {useState} from 'react';
import {
  Bell,
  Check,
  Coins,
  Crown,
  LogOut,
  Tag,
} from 'lucide-react';
import {POWERPASS_PLANS, REWARD_COUPONS} from '../../data/profileDefaults';
import {formatCurrency, getVehicleById} from '../../data/vehicles';
import {
  AppNotification,
  ClaimRecord,
  CoinTransaction,
  PowerPassPlan,
  PowerPassState,
  TripBooking,
  UserPreferences,
  UserProfile,
} from '../../types';

export function RewardsSection({
  appliedCouponCode,
  onApplyCoupon,
}: {
  appliedCouponCode: string | null;
  onApplyCoupon: (code: string | null) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-[#111315]">My rewards</h2>
        <p className="text-sm text-[#5C6066] mt-1">
          Apply a coupon below and it will automatically discount your next
          parcel booking fare.
        </p>
      </div>

      <div className="space-y-3">
        {REWARD_COUPONS.map((coupon) => {
          const active = appliedCouponCode === coupon.code;
          return (
            <div
              key={coupon.id}
              className={`bg-white border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                active ? 'border-[#111315] ring-1 ring-[#111315]' : 'border-[#E4E4E0]'
              }`}
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#F5B800]/20 flex items-center justify-center text-[#111315] shrink-0">
                  <Tag className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-sm font-mono font-extrabold text-[#111315]">
                      {coupon.code}
                    </span>
                    <span className="text-xs text-[#5C6066]">
                      · {coupon.expiresLabel}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[#111315] mt-0.5">
                    {coupon.title}
                  </div>
                  <p className="text-xs text-[#5C6066] mt-0.5">
                    {coupon.description} Min fare{' '}
                    {formatCurrency(coupon.minFare)}.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onApplyCoupon(active ? null : coupon.code)}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#111315] text-white'
                    : 'bg-[#F5B800] hover:bg-[#E0A800] text-[#111315]'
                }`}
              >
                {active ? 'Applied ✓' : 'Apply coupon'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PowerPassSection({
  passState,
  walletBalance,
  onActivatePlan,
  onCancelPass,
}: {
  passState: PowerPassState;
  walletBalance: number;
  onActivatePlan: (plan: PowerPassPlan) => void;
  onCancelPass: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const activePlan = POWERPASS_PLANS.find(
    (p) => p.id === passState.activePlanId
  );

  const handleActivate = (plan: PowerPassPlan) => {
    setError(null);
    if (walletBalance < plan.price) {
      setError(
        `Add ${formatCurrency(
          plan.price - walletBalance
        )} to your PortLug Wallet under Payments first.`
      );
      return;
    }
    onActivatePlan(plan);
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-extrabold text-[#111315]">PowerPass</h2>
        <p className="text-sm text-[#5C6066] mt-1">
          Save on every luggage and truck dispatch with monthly distance
          discounts and free extra stops.
        </p>
      </div>

      {activePlan && (
        <div className="bg-[#111315] text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5B800]">
              <Crown className="w-4 h-4" />
              Active membership
            </div>
            <div className="text-xl font-extrabold">{activePlan.name}</div>
            <div className="text-xs text-[#B6BAC2] font-mono tabular-nums">
              {passState.tripsRemaining} trips left · Expires{' '}
              {passState.expiresAt
                ? new Date(passState.expiresAt).toLocaleDateString('en-IN')
                : '30 days'}{' '}
              · Saved {formatCurrency(passState.totalSaved)}
            </div>
          </div>
          <button
            type="button"
            onClick={onCancelPass}
            className="px-4 py-2 rounded-lg border border-white/20 hover:bg-white/10 text-xs font-semibold text-white cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            Cancel pass
          </button>
        </div>
      )}

      {error && <p className="text-xs font-semibold text-[#DC2626]">{error}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {POWERPASS_PLANS.map((plan) => {
          const isCurrent = passState.activePlanId === plan.id;
          return (
            <div
              key={plan.id}
              className={`bg-white border rounded-2xl p-6 flex flex-col justify-between gap-5 ${
                isCurrent
                  ? 'border-[#111315] ring-1 ring-[#111315]'
                  : 'border-[#E4E4E0]'
              }`}
            >
              <div>
                <div className="text-xs font-medium text-[#5C6066]">
                  {plan.durationDays} days · up to {plan.maxTrips} trips
                </div>
                <h3 className="mt-1 text-lg font-extrabold text-[#111315]">
                  {plan.name}
                </h3>
                <p className="text-xs text-[#5C6066] mt-1">{plan.highlight}</p>

                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold font-mono tabular-nums text-[#111315]">
                    {formatCurrency(plan.price)}
                  </span>
                  <span className="text-xs text-[#5C6066]">/ month</span>
                </div>

                <ul className="mt-5 space-y-2 text-xs text-[#111315]">
                  {plan.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-[#166534] mt-0.5 shrink-0" />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent}
                onClick={() => handleActivate(plan)}
                className={`w-full h-11 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed ${
                  isCurrent
                    ? 'bg-[#E4E4E0] text-[#5C6066]'
                    : 'bg-[#F5B800] hover:bg-[#E0A800] text-[#111315]'
                }`}
              >
                {isCurrent
                  ? 'Active plan'
                  : `Activate with Wallet (${formatCurrency(plan.price)})`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CoinsSection({
  coinBalance,
  coinHistory,
  autoRedeemCoins,
  onToggleAutoRedeem,
}: {
  coinBalance: number;
  coinHistory: CoinTransaction[];
  autoRedeemCoins: boolean;
  onToggleAutoRedeem: (next: boolean) => void;
}) {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-extrabold text-[#111315]">PortLug Coins</h2>
        <p className="text-sm text-[#5C6066] mt-1">
          Earn 25 coins on every completed parcel delivery and 50 coins per
          referral. 1 coin = ₹1 off at checkout (up to 50 coins per trip).
        </p>
      </div>

      <div className="bg-[#111315] text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#B6BAC2]">
            <Coins className="w-4 h-4 text-[#F5B800]" />
            <span>Available balance</span>
          </div>
          <div className="mt-1.5 text-3xl font-extrabold font-mono tabular-nums text-[#F5B800]">
            {coinBalance} coins
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleAutoRedeem(!autoRedeemCoins)}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto ${
            autoRedeemCoins
              ? 'bg-[#F5B800] text-[#111315]'
              : 'bg-white/10 text-white hover:bg-white/20'
          }`}
        >
          {autoRedeemCoins
            ? 'Auto-apply at checkout: ON'
            : 'Auto-apply at checkout: OFF'}
        </button>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-bold text-[#111315]">Coin activity</h3>
        <div className="bg-white border border-[#E4E4E0] rounded-2xl divide-y divide-[#E4E4E0]">
          {coinHistory.map((item) => (
            <div
              key={item.id}
              className="px-5 py-3.5 flex items-center justify-between gap-4"
            >
              <div>
                <div className="text-sm font-semibold text-[#111315]">
                  {item.label}
                </div>
                <div className="text-xs text-[#5C6066] mt-0.5">
                  {new Date(item.createdAt).toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
              <span
                className={`text-sm font-bold font-mono tabular-nums ${
                  item.coins >= 0 ? 'text-[#166534]' : 'text-[#DC2626]'
                }`}
              >
                {item.coins >= 0 ? `+${item.coins}` : item.coins}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function NotificationsSection({
  notifications,
  onMarkAllRead,
  onMarkRead,
  onClearAll,
}: {
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
  onClearAll: () => void;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#111315]">
            Notifications
          </h2>
          <p className="text-sm text-[#5C6066] mt-1">
            Booking alerts, PowerPass reminders, coins earned, and claim
            updates.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onMarkAllRead}
            className="px-3 py-1.5 rounded-lg border border-[#E4E4E0] hover:border-[#111315] text-xs font-semibold text-[#111315] cursor-pointer whitespace-nowrap"
          >
            Mark all read
          </button>
          <button
            type="button"
            onClick={onClearAll}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#DC2626] hover:bg-[#FEE2E2]/50 cursor-pointer whitespace-nowrap"
          >
            Clear all
          </button>
        </div>
      </div>

      {notifications.length === 0 ? (
        <div className="bg-white border border-[#E4E4E0] rounded-2xl p-10 text-center">
          <Bell className="w-8 h-8 text-[#9CA0A6] mx-auto mb-2" />
          <p className="text-sm font-semibold text-[#111315]">
            You are all caught up
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E4E4E0] rounded-2xl divide-y divide-[#E4E4E0]">
          {notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onMarkRead(n.id)}
              className={`w-full text-left px-5 py-4 flex items-start justify-between gap-4 transition-colors cursor-pointer ${
                n.read ? 'bg-white' : 'bg-[#FFFBEB]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#111315]">{n.title}</div>
                <p className="text-xs text-[#5C6066] mt-0.5 leading-relaxed">
                  {n.message}
                </p>
                <div className="text-[11px] text-[#8C9096] mt-1 font-mono">
                  {new Date(n.createdAt).toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
              {!n.read && (
                <span className="text-[11px] font-semibold text-[#B45309] shrink-0">
                  Unread
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ClaimsSection({
  trips,
  claims,
  onSubmitClaim,
}: {
  trips: TripBooking[];
  claims: ClaimRecord[];
  onSubmitClaim: (claim: Omit<ClaimRecord, 'id' | 'status' | 'createdAt'>) => void;
}) {
  const [tripId, setTripId] = useState(trips[0]?.id ?? '');
  const [issueType, setIssueType] =
    useState<ClaimRecord['issueType']>('damaged');
  const [amount, setAmount] = useState('500');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const chosenTripId = tripId || trips[0]?.id || '';
    if (!chosenTripId) {
      setError('Complete or book a parcel trip first to file a claim.');
      return;
    }
    if (!description.trim()) {
      setError('Briefly explain the issue with your parcel or fare.');
      return;
    }
    onSubmitClaim({
      tripId: chosenTripId,
      issueType,
      amountClaimed: Math.max(0, Number(amount) || 0),
      description: description.trim(),
    });
    setDescription('');
    setAmount('500');
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-extrabold text-[#111315]">
          Transit & luggage claims
        </h2>
        <p className="text-sm text-[#5C6066] mt-1">
          Report damaged items, missing cartons, delays, or fare disputes for
          any booked parcel.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E4E4E0] rounded-2xl p-6 space-y-4"
      >
        <h3 className="text-sm font-bold text-[#111315]">File a new claim</h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#5C6066] mb-1">
              Booking ID
            </label>
            <select
              value={tripId || trips[0]?.id || ''}
              onChange={(e) => setTripId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E4E4E0] text-xs font-mono bg-white focus:outline-none focus:border-[#111315]"
            >
              {trips.length === 0 && <option value="">No trips yet</option>}
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id} · {getVehicleById(t.vehicleId).shortName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5C6066] mb-1">
              Issue type
            </label>
            <select
              value={issueType}
              onChange={(e) =>
                setIssueType(e.target.value as ClaimRecord['issueType'])
              }
              className="w-full h-10 px-3 rounded-lg border border-[#E4E4E0] text-xs bg-white focus:outline-none focus:border-[#111315]"
            >
              <option value="damaged">Damaged luggage</option>
              <option value="missing">Missing item / box</option>
              <option value="delay">Major delivery delay</option>
              <option value="fare">Fare dispute</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5C6066] mb-1">
              Claim amount (₹)
            </label>
            <input
              type="number"
              min={0}
              max={10000}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E4E4E0] text-xs font-mono focus:outline-none focus:border-[#111315]"
            />
          </div>
        </div>

        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe what happened, items affected, and any remarks from pickup/drop."
          className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E0] text-sm focus:outline-none focus:border-[#111315] resize-none"
        />

        {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}

        <button
          type="submit"
          className="px-5 py-2.5 rounded-lg bg-[#111315] hover:bg-[#23262B] text-white text-xs font-bold cursor-pointer"
        >
          Submit claim
        </button>
      </form>

      {claims.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-[#111315]">Submitted claims</h3>
          <div className="bg-white border border-[#E4E4E0] rounded-2xl divide-y divide-[#E4E4E0]">
            {claims.map((claim) => (
              <div
                key={claim.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs text-[#5C6066] font-mono tabular-nums">
                    {claim.id} · Trip {claim.tripId} ·{' '}
                    {formatCurrency(claim.amountClaimed)}
                  </div>
                  <div className="text-sm font-bold text-[#111315] capitalize mt-0.5">
                    {claim.issueType} issue
                  </div>
                  <p className="text-xs text-[#5C6066] mt-0.5">
                    {claim.description}
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#B45309] capitalize shrink-0">
                  {claim.status.replace('_', ' ')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function SettingsSection({
  user,
  preferences,
  onUpdateProfile,
  onUpdatePreferences,
  onLogout,
  onClearData,
}: {
  user: UserProfile;
  preferences: UserPreferences;
  onUpdateProfile: (updates: Partial<UserProfile>) => void;
  onUpdatePreferences: (updates: Partial<UserPreferences>) => void;
  onLogout: () => void;
  onClearData: () => void;
}) {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [email, setEmail] = useState(user.email);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !email.trim()) return;
    onUpdateProfile({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim().toLowerCase(),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-extrabold text-[#111315]">Settings</h2>
        <p className="text-sm text-[#5C6066] mt-1">
          Update your registered phone, email, notifications, and account data.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white border border-[#E4E4E0] rounded-2xl p-6 space-y-4"
      >
        <h3 className="text-sm font-bold text-[#111315]">Account profile</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#5C6066] mb-1">
              Full name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E4E4E0] text-sm focus:outline-none focus:border-[#111315]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5C6066] mb-1">
              Phone number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E4E4E0] text-sm font-mono focus:outline-none focus:border-[#111315]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5C6066] mb-1">
              Email address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E4E4E0] text-sm focus:outline-none focus:border-[#111315]"
            />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-[#F5B800] hover:bg-[#E0A800] text-[#111315] text-xs font-bold cursor-pointer"
          >
            Save changes
          </button>
          {savedNotice && (
            <span className="text-xs font-semibold text-[#166534]">
              Profile updated
            </span>
          )}
        </div>
      </form>

      {/* Preferences toggles */}
      <div className="bg-white border border-[#E4E4E0] rounded-2xl divide-y divide-[#E4E4E0]">
        {(
          [
            {
              key: 'smsAlerts',
              label: 'SMS dispatch updates',
              desc: 'Receive driver arrival and loading updates via SMS.',
            },
            {
              key: 'emailReceipts',
              label: 'Email PDF receipts',
              desc: 'Send fare receipts and claim confirmations to your email.',
            },
            {
              key: 'promoOffers',
              label: 'Rewards & PowerPass offers',
              desc: 'Get notified about new luggage coupons and bonus coins.',
            },
            {
              key: 'liveShareByDefault',
              label: 'Auto-share tracking link',
              desc: 'Prepare a shareable tracking link whenever a trip starts.',
            },
          ] as const
        ).map((item) => {
          const enabled = preferences[item.key];
          return (
            <div
              key={item.key}
              className="px-5 py-4 flex items-center justify-between gap-4"
            >
              <div>
                <div className="text-sm font-semibold text-[#111315]">
                  {item.label}
                </div>
                <div className="text-xs text-[#5C6066] mt-0.5">{item.desc}</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                onClick={() => onUpdatePreferences({[item.key]: !enabled})}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                  enabled ? 'bg-[#111315]' : 'bg-[#D4D4CE]'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    enabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          );
        })}
      </div>

      {/* Account Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E4E4E0] hover:border-[#111315] bg-white text-xs font-bold text-[#111315] cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>

        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="px-4 py-2.5 rounded-lg text-xs font-semibold text-[#DC2626] hover:bg-[#FEE2E2]/50 cursor-pointer"
          >
            Reset local trip history
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#DC2626] font-medium">
              Delete all trips & claims?
            </span>
            <button
              type="button"
              onClick={() => {
                onClearData();
                setConfirmClear(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-bold cursor-pointer"
            >
              Confirm reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="px-3 py-1.5 rounded-lg border border-[#E4E4E0] text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
