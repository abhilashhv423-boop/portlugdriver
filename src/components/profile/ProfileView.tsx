import {
  Bell,
  ChevronRight,
  Coins,
  CreditCard,
  Crown,
  FileWarning,
  Gift,
  HelpCircle,
  Package,
  Settings,
  Shield,
  Tag,
} from 'lucide-react';
import {
  AppNotification,
  ClaimRecord,
  CoinTransaction,
  EmergencyContact,
  PaymentMethod,
  PowerPassPlan,
  PowerPassState,
  ProfileSectionId,
  SupportTicket,
  TripBooking,
  UserPreferences,
  UserProfile,
  WalletTransaction,
} from '../../types';
import {formatCurrency} from '../../data/vehicles';
import {
  HelpSection,
  MyParcelsSummarySection,
  PaymentsSection,
  ReferSection,
  SafetySection,
} from './ProfileSectionsA';
import {
  ClaimsSection,
  CoinsSection,
  NotificationsSection,
  PowerPassSection,
  RewardsSection,
  SettingsSection,
} from './ProfileSectionsB';

interface ProfileViewProps {
  user: UserProfile;
  activeSection: ProfileSectionId;
  onSelectSection: (section: ProfileSectionId) => void;
  trips: TripBooking[];
  walletBalance: number;
  walletTransactions: WalletTransaction[];
  coinBalance: number;
  coinHistory: CoinTransaction[];
  autoRedeemCoins: boolean;
  onToggleAutoRedeemCoins: (next: boolean) => void;
  appliedCouponCode: string | null;
  onApplyCoupon: (code: string | null) => void;
  passState: PowerPassState;
  onActivatePlan: (plan: PowerPassPlan) => void;
  onCancelPass: () => void;
  notifications: AppNotification[];
  onMarkAllNotificationsRead: () => void;
  onMarkNotificationRead: (id: string) => void;
  onClearNotifications: () => void;
  claims: ClaimRecord[];
  onSubmitClaim: (
    claim: Omit<ClaimRecord, 'id' | 'status' | 'createdAt'>
  ) => void;
  contacts: EmergencyContact[];
  onAddContact: (c: Omit<EmergencyContact, 'id'>) => void;
  onDeleteContact: (id: string) => void;
  onTriggerSafetyLog: () => void;
  tickets: SupportTicket[];
  onCreateTicket: (subject: string, message: string) => void;
  referralCount: number;
  onSimulateReferral: () => void;
  preferences: UserPreferences;
  onUpdateProfile: (updates: Partial<UserProfile>) => void;
  onUpdatePreferences: (updates: Partial<UserPreferences>) => void;
  onAddMoney: (amount: number) => void;
  onSelectDefaultPayment: (method: PaymentMethod) => void;
  onOpenFullParcels: () => void;
  onTrackActive: (tripId: string) => void;
  onRebook: (trip: TripBooking) => void;
  onLogout: () => void;
  onClearData: () => void;
}

const MENU_ITEMS: Array<{
  id: ProfileSectionId;
  label: string;
  Icon: typeof HelpCircle;
}> = [
  {id: 'help', label: 'Help', Icon: HelpCircle},
  {id: 'payments', label: 'Payments', Icon: CreditCard},
  {id: 'my-parcels', label: 'My Parcels', Icon: Package},
  {id: 'safety', label: 'Safety', Icon: Shield},
  {id: 'refer', label: 'Refer & Earn', Icon: Gift},
  {id: 'rewards', label: 'My Rewards', Icon: Tag},
  {id: 'powerpass', label: 'PowerPass', Icon: Crown},
  {id: 'coins', label: 'PortLug Coins', Icon: Coins},
  {id: 'notifications', label: 'Notifications', Icon: Bell},
  {id: 'claims', label: 'Claims', Icon: FileWarning},
  {id: 'settings', label: 'Settings', Icon: Settings},
];

export function ProfileView(props: ProfileViewProps) {
  const {
    user,
    activeSection,
    onSelectSection,
    walletBalance,
    coinBalance,
    notifications,
    passState,
    claims,
  } = props;

  const unreadCount = notifications.filter((n) => !n.read).length;
  const initials =
    user.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'U';

  const getRightMeta = (id: ProfileSectionId): string | null => {
    if (id === 'payments') return formatCurrency(walletBalance);
    if (id === 'coins') return `${coinBalance}`;
    if (id === 'notifications' && unreadCount > 0) return `${unreadCount} new`;
    if (id === 'powerpass' && passState.activePlanId) return 'Active';
    if (id === 'claims' && claims.length > 0) return `${claims.length}`;
    return null;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Top Profile Identity Banner */}
      <div className="bg-white border border-[#E4E4E0] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 mb-6">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-[#111315] text-[#F5B800] font-extrabold text-lg flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold text-[#111315] truncate">
              {user.name}
            </h1>
            <div className="text-xs text-[#5C6066] mt-0.5 truncate">
              <span className="font-mono">{user.phone}</span>
              <span aria-hidden="true"> · </span>
              <span>{user.email}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6 shrink-0 border-t sm:border-t-0 sm:border-l border-[#E4E4E0] pt-4 sm:pt-0 sm:pl-6">
          <div>
            <div className="text-[11px] font-medium text-[#5C6066]">Wallet</div>
            <div className="text-base font-extrabold font-mono tabular-nums text-[#111315]">
              {formatCurrency(walletBalance)}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#5C6066]">
              PortLug Coins
            </div>
            <div className="text-base font-extrabold font-mono tabular-nums text-[#111315]">
              {coinBalance}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-[#5C6066]">
              PowerPass
            </div>
            <div className="text-base font-extrabold text-[#111315]">
              {passState.activePlanId
                ? passState.activePlanId === 'pro'
                  ? 'Pro'
                  : 'Lite'
                : 'None'}
            </div>
          </div>
        </div>
      </div>

      {/* Main Split: 11-Section Sidebar + Active Panel */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-72 shrink-0 bg-white border border-[#E4E4E0] rounded-2xl overflow-hidden">
          <nav className="divide-y divide-[#F2F2EE]" aria-label="Profile sections">
            {MENU_ITEMS.map(({id, label, Icon}) => {
              const active = activeSection === id;
              const meta = getRightMeta(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectSection(id)}
                  className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F5B800]/18 text-[#111315] font-bold'
                      : 'text-[#111315] hover:bg-[#F7F7F5] font-medium'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[#111315]' : 'text-[#5C6066]'
                      }`}
                    />
                    <span className="text-sm truncate">{label}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {meta && (
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          id === 'notifications' && unreadCount > 0
                            ? 'text-[#B45309] font-semibold'
                            : 'text-[#5C6066]'
                        }`}
                      >
                        {meta}
                      </span>
                    )}
                    <ChevronRight className="w-3.5 h-3.5 text-[#9CA0A6]" />
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Mobile Horizontal Tab Scroller */}
        <div className="lg:hidden w-full overflow-x-auto pb-1 -mx-1 px-1">
          <div className="flex items-center gap-1.5 w-max">
            {MENU_ITEMS.map(({id, label}) => {
              const active = activeSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectSection(id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#111315] text-white'
                      : 'bg-white border border-[#E4E4E0] text-[#5C6066]'
                  }`}
                >
                  {label}
                  {id === 'notifications' && unreadCount > 0
                    ? ` (${unreadCount})`
                    : ''}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Section Body */}
        <div className="flex-1 min-w-0 w-full">
          {activeSection === 'help' && (
            <HelpSection
              tickets={props.tickets}
              onCreateTicket={props.onCreateTicket}
            />
          )}
          {activeSection === 'payments' && (
            <PaymentsSection
              walletBalance={walletBalance}
              transactions={props.walletTransactions}
              defaultPayment={props.preferences.defaultPayment}
              onSelectDefaultPayment={props.onSelectDefaultPayment}
              onAddMoney={props.onAddMoney}
            />
          )}
          {activeSection === 'my-parcels' && (
            <MyParcelsSummarySection
              trips={props.trips}
              onOpenFullParcels={props.onOpenFullParcels}
              onTrackActive={props.onTrackActive}
              onRebook={props.onRebook}
            />
          )}
          {activeSection === 'safety' && (
            <SafetySection
              contacts={props.contacts}
              onAddContact={props.onAddContact}
              onDeleteContact={props.onDeleteContact}
              onTriggerSafetyLog={props.onTriggerSafetyLog}
            />
          )}
          {activeSection === 'refer' && (
            <ReferSection
              user={user}
              referralCount={props.referralCount}
              onSimulateReferral={props.onSimulateReferral}
            />
          )}
          {activeSection === 'rewards' && (
            <RewardsSection
              appliedCouponCode={props.appliedCouponCode}
              onApplyCoupon={props.onApplyCoupon}
            />
          )}
          {activeSection === 'powerpass' && (
            <PowerPassSection
              passState={passState}
              walletBalance={walletBalance}
              onActivatePlan={props.onActivatePlan}
              onCancelPass={props.onCancelPass}
            />
          )}
          {activeSection === 'coins' && (
            <CoinsSection
              coinBalance={coinBalance}
              coinHistory={props.coinHistory}
              autoRedeemCoins={props.autoRedeemCoins}
              onToggleAutoRedeem={props.onToggleAutoRedeemCoins}
            />
          )}
          {activeSection === 'notifications' && (
            <NotificationsSection
              notifications={notifications}
              onMarkAllRead={props.onMarkAllNotificationsRead}
              onMarkRead={props.onMarkNotificationRead}
              onClearAll={props.onClearNotifications}
            />
          )}
          {activeSection === 'claims' && (
            <ClaimsSection
              trips={props.trips}
              claims={claims}
              onSubmitClaim={props.onSubmitClaim}
            />
          )}
          {activeSection === 'settings' && (
            <SettingsSection
              user={user}
              preferences={props.preferences}
              onUpdateProfile={props.onUpdateProfile}
              onUpdatePreferences={props.onUpdatePreferences}
              onLogout={props.onLogout}
              onClearData={props.onClearData}
            />
          )}
        </div>
      </div>
    </div>
  );
}
