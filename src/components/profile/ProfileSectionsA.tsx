import {useState} from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  CreditCard,
  Gift,
  Plus,
  Search,
  ShieldAlert,
  Share2,
  Trash2,
  Wallet,
} from 'lucide-react';
import {HELP_FAQS} from '../../data/profileDefaults';
import {formatCurrency, getVehicleById} from '../../data/vehicles';
import {
  EmergencyContact,
  PaymentMethod,
  SupportTicket,
  TripBooking,
  UserProfile,
  WalletTransaction,
} from '../../types';

export function HelpSection({
  tickets,
  onCreateTicket,
}: {
  tickets: SupportTicket[];
  onCreateTicket: (subject: string, message: string) => void;
}) {
  const [faqQuery, setFaqQuery] = useState('');
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const filteredFaqs = HELP_FAQS.filter(
    (item) =>
      item.q.toLowerCase().includes(faqQuery.toLowerCase()) ||
      item.a.toLowerCase().includes(faqQuery.toLowerCase()) ||
      item.topic.toLowerCase().includes(faqQuery.toLowerCase())
  );

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!subject.trim() || !message.trim()) {
      setError('Enter both a subject and details about your request.');
      return;
    }
    onCreateTicket(subject.trim(), message.trim());
    setSubject('');
    setMessage('');
    setSubmitted(true);
    window.setTimeout(() => setSubmitted(false), 3000);
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-extrabold text-[#111315]">
          Help & support
        </h2>
        <p className="text-sm text-[#5C6066] mt-1">
          Find quick answers or raise a ticket for any booking or luggage issue.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#8C9096] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={faqQuery}
          onChange={(e) => setFaqQuery(e.target.value)}
          placeholder="Search help topics (fare, loading, helpers, claims)"
          className="w-full h-10 pl-9 pr-3 rounded-lg bg-white border border-[#E4E4E0] text-sm focus:outline-none focus:border-[#111315]"
        />
      </div>

      <div className="bg-white border border-[#E4E4E0] rounded-2xl divide-y divide-[#E4E4E0]">
        {filteredFaqs.map((faq, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div key={faq.q}>
              <button
                type="button"
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                className="w-full text-left px-5 py-4 flex items-center justify-between gap-4 cursor-pointer hover:bg-[#F7F7F5]/60 transition-colors"
              >
                <div>
                  <span className="text-[11px] font-medium text-[#5C6066]">
                    {faq.topic}
                  </span>
                  <div className="text-sm font-bold text-[#111315] mt-0.5">
                    {faq.q}
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#5C6066] shrink-0 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <p className="px-5 pb-4 text-sm text-[#5C6066] leading-relaxed">
                  {faq.a}
                </p>
              )}
            </div>
          );
        })}
        {filteredFaqs.length === 0 && (
          <p className="p-5 text-sm text-[#5C6066]">
            No help articles matched your search. Raise a ticket below.
          </p>
        )}
      </div>

      <form
        onSubmit={handleSubmitTicket}
        className="bg-white border border-[#E4E4E0] rounded-2xl p-6 space-y-4"
      >
        <h3 className="text-sm font-bold text-[#111315]">Raise a support ticket</h3>
        <input
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Subject (e.g., Driver waited too long / receipt help)"
          className="w-full h-10 px-3.5 rounded-lg border border-[#E4E4E0] text-sm focus:outline-none focus:border-[#111315]"
        />
        <textarea
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Describe your booking ID and how we can help"
          className="w-full px-3.5 py-2.5 rounded-lg border border-[#E4E4E0] text-sm focus:outline-none focus:border-[#111315] resize-none"
        />
        {error && <p className="text-xs text-[#DC2626]">{error}</p>}
        {submitted && (
          <p className="text-xs font-medium text-[#166534]">
            Ticket submitted. We saved it below for tracking.
          </p>
        )}
        <button
          type="submit"
          className="px-5 py-2.5 rounded-lg bg-[#111315] hover:bg-[#23262B] text-white text-xs font-bold transition-colors cursor-pointer"
        >
          Submit ticket
        </button>
      </form>

      {tickets.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-[#111315]">Your tickets</h3>
          <div className="bg-white border border-[#E4E4E0] rounded-2xl divide-y divide-[#E4E4E0]">
            {tickets.map((t) => (
              <div
                key={t.id}
                className="px-5 py-3.5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#111315] truncate">
                    {t.subject}
                  </div>
                  <div className="text-xs text-[#5C6066] mt-0.5 truncate">
                    {t.id} · {new Date(t.createdAt).toLocaleDateString('en-IN')}
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#B45309] whitespace-nowrap shrink-0">
                  {t.status === 'open' ? 'Open' : 'Resolved'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function PaymentsSection({
  walletBalance,
  transactions,
  defaultPayment,
  onSelectDefaultPayment,
  onAddMoney,
}: {
  walletBalance: number;
  transactions: WalletTransaction[];
  defaultPayment: PaymentMethod;
  onSelectDefaultPayment: (method: PaymentMethod) => void;
  onAddMoney: (amount: number) => void;
}) {
  const [customAmount, setCustomAmount] = useState('500');
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleTopUp = (amt: number) => {
    if (!Number.isFinite(amt) || amt <= 0) return;
    onAddMoney(Math.round(amt));
    setFeedback(`${formatCurrency(Math.round(amt))} added to PortLug Wallet.`);
    window.setTimeout(() => setFeedback(null), 3000);
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-extrabold text-[#111315]">
          Payments & wallet
        </h2>
        <p className="text-sm text-[#5C6066] mt-1">
          Top up your PortLug Wallet or pick your default checkout method.
        </p>
      </div>

      {/* Wallet Card */}
      <div className="bg-[#111315] text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#B6BAC2]">
            <Wallet className="w-4 h-4 text-[#F5B800]" />
            <span>PortLug Wallet balance</span>
          </div>
          <div className="mt-2 text-3xl font-extrabold font-mono tabular-nums text-white">
            {formatCurrency(walletBalance)}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[250, 500, 1000].map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => handleTopUp(amt)}
              className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-mono font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              +{formatCurrency(amt)}
            </button>
          ))}
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={50}
              max={10000}
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
              className="w-24 h-9 px-2.5 rounded-lg bg-white/10 border border-white/15 text-xs font-mono text-white focus:outline-none focus:border-[#F5B800]"
            />
            <button
              type="button"
              onClick={() => handleTopUp(Number(customAmount))}
              className="h-9 px-3.5 rounded-lg bg-[#F5B800] hover:bg-[#E0A800] text-[#111315] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              Add
            </button>
          </div>
        </div>
      </div>

      {feedback && (
        <p className="text-xs font-semibold text-[#166534]">{feedback}</p>
      )}

      {/* Default Payment Method */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-[#111315]">
          Default payment method
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              {
                id: 'wallet',
                label: 'PortLug Wallet',
                sub: `Balance ${formatCurrency(walletBalance)}`,
              },
              {
                id: 'upi',
                label: 'UPI Instant Pay',
                sub: 'GPay, PhonePe, Paytm',
              },
              {
                id: 'cash',
                label: 'Cash / Card on drop',
                sub: 'Pay partner at delivery',
              },
            ] as const
          ).map((item) => {
            const active = defaultPayment === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectDefaultPayment(item.id)}
                className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'border-[#111315] bg-[#F5B800]/15 ring-1 ring-[#111315]'
                    : 'border-[#E4E4E0] bg-white hover:border-[#C7C7C0]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <CreditCard className="w-4 h-4 text-[#111315]" />
                  {active && <Check className="w-4 h-4 text-[#111315]" />}
                </div>
                <div className="mt-2.5 text-sm font-bold text-[#111315]">
                  {item.label}
                </div>
                <div className="text-xs text-[#5C6066] mt-0.5">{item.sub}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Wallet Ledger */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-[#111315]">
          Wallet transaction history
        </h3>
        <div className="bg-white border border-[#E4E4E0] rounded-2xl divide-y divide-[#E4E4E0]">
          {transactions.map((tx) => (
            <div
              key={tx.id}
              className="px-5 py-3.5 flex items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#111315] truncate">
                  {tx.title}
                </div>
                <div className="text-xs text-[#5C6066] mt-0.5">
                  {tx.method} ·{' '}
                  {new Date(tx.createdAt).toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
              <div
                className={`text-sm font-bold font-mono tabular-nums whitespace-nowrap shrink-0 ${
                  tx.amount >= 0 ? 'text-[#166534]' : 'text-[#111315]'
                }`}
              >
                {tx.amount >= 0 ? '+' : '-'}
                {formatCurrency(Math.abs(tx.amount))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function MyParcelsSummarySection({
  trips,
  onOpenFullParcels,
  onTrackActive,
  onRebook,
}: {
  trips: TripBooking[];
  onOpenFullParcels: () => void;
  onTrackActive: (tripId: string) => void;
  onRebook: (trip: TripBooking) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#111315]">My parcels</h2>
          <p className="text-sm text-[#5C6066] mt-1">
            Recent luggage and cargo dispatches linked to your account.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenFullParcels}
          className="px-3.5 py-2 rounded-lg border border-[#E4E4E0] hover:border-[#111315] text-xs font-semibold text-[#111315] cursor-pointer whitespace-nowrap"
        >
          View all parcels
        </button>
      </div>

      {trips.length === 0 ? (
        <div className="bg-white border border-[#E4E4E0] rounded-2xl p-8 text-center">
          <p className="text-sm font-semibold text-[#111315]">
            No parcel bookings yet
          </p>
          <p className="text-xs text-[#5C6066] mt-1">
            Head to the Parcel tab to book your first vehicle.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E4E4E0] rounded-2xl divide-y divide-[#E4E4E0]">
          {trips.slice(0, 6).map((trip) => {
            const vehicle = getVehicleById(trip.vehicleId);
            const active =
              trip.status !== 'completed' && trip.status !== 'cancelled';
            return (
              <div
                key={trip.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs text-[#5C6066] font-mono tabular-nums">
                    {trip.id} · {vehicle.name} ·{' '}
                    {formatCurrency(trip.fare.total)}
                  </div>
                  <div className="text-sm font-bold text-[#111315] truncate mt-0.5">
                    {trip.pickup.label} → {trip.drop.label}
                  </div>
                </div>
                {active ? (
                  <button
                    type="button"
                    onClick={() => onTrackActive(trip.id)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#F5B800] text-[#111315] text-xs font-bold cursor-pointer self-start sm:self-auto whitespace-nowrap"
                  >
                    Track live
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onRebook(trip)}
                    className="px-3.5 py-1.5 rounded-lg border border-[#E4E4E0] hover:border-[#111315] text-[#111315] text-xs font-semibold cursor-pointer self-start sm:self-auto whitespace-nowrap"
                  >
                    Rebook
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function SafetySection({
  contacts,
  onAddContact,
  onDeleteContact,
  onTriggerSafetyLog,
}: {
  contacts: EmergencyContact[];
  onAddContact: (c: Omit<EmergencyContact, 'id'>) => void;
  onDeleteContact: (id: string) => void;
  onTriggerSafetyLog: () => void;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relation, setRelation] = useState('Family');
  const [sosNotice, setSosNotice] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || phone.replace(/\D/g, '').length < 8) return;
    onAddContact({
      name: name.trim(),
      phone: phone.trim(),
      relation: relation.trim() || 'Contact',
    });
    setName('');
    setPhone('');
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-extrabold text-[#111315]">
          Safety & emergency tools
        </h2>
        <p className="text-sm text-[#5C6066] mt-1">
          Protect every luggage dispatch with trusted contacts, live link
          sharing, and SOS alerts.
        </p>
      </div>

      {/* SOS & Live Share */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-[#991B1B]">
                Emergency SOS alert
              </h3>
              <p className="text-xs text-[#7F1D1D] mt-1 leading-relaxed">
                Notify your trusted contacts immediately during an active haul
                (simulated alert preview logged to Notifications).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onTriggerSafetyLog();
              setSosNotice(true);
              window.setTimeout(() => setSosNotice(false), 4000);
            }}
            className="h-10 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold transition-colors cursor-pointer"
          >
            {sosNotice ? 'Safety alert logged' : 'Send SOS test alert'}
          </button>
        </div>

        <div className="bg-white border border-[#E4E4E0] rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3">
            <Share2 className="w-5 h-5 text-[#111315] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-[#111315]">
                Share live trip status
              </h3>
              <p className="text-xs text-[#5C6066] mt-1 leading-relaxed">
                Copy a tracking link so family or your receiver can follow your
                truck route from pickup to drop-off.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(window.location.href);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2500);
            }}
            className="h-10 rounded-lg border border-[#E4E4E0] hover:border-[#111315] text-[#111315] text-xs font-bold transition-colors cursor-pointer"
          >
            {copied ? 'Tracking link copied' : 'Copy live tracking link'}
          </button>
        </div>
      </div>

      {/* Trusted contacts */}
      <div className="bg-white border border-[#E4E4E0] rounded-2xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-[#111315]">
          Trusted emergency contacts
        </h3>

        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contact name"
            className="h-10 px-3 rounded-lg border border-[#E4E4E0] text-sm focus:outline-none focus:border-[#111315]"
          />
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone number"
            className="h-10 px-3 rounded-lg border border-[#E4E4E0] text-sm font-mono focus:outline-none focus:border-[#111315]"
          />
          <input
            type="text"
            value={relation}
            onChange={(e) => setRelation(e.target.value)}
            placeholder="Relation"
            className="h-10 px-3 rounded-lg border border-[#E4E4E0] text-sm focus:outline-none focus:border-[#111315]"
          />
          <button
            type="submit"
            className="h-10 rounded-lg bg-[#111315] hover:bg-[#23262B] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add contact
          </button>
        </form>

        {contacts.length === 0 ? (
          <p className="text-xs text-[#5C6066]">
            No emergency contacts added yet.
          </p>
        ) : (
          <div className="divide-y divide-[#E4E4E0]">
            {contacts.map((c) => (
              <div
                key={c.id}
                className="py-3 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-sm font-semibold text-[#111315]">
                    {c.name}
                  </div>
                  <div className="text-xs font-mono text-[#5C6066]">
                    {c.phone} · {c.relation}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteContact(c.id)}
                  aria-label={`Remove ${c.name}`}
                  className="p-1.5 text-[#8C9096] hover:text-[#DC2626] rounded cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function ReferSection({
  user,
  referralCount,
  onSimulateReferral,
}: {
  user: UserProfile;
  referralCount: number;
  onSimulateReferral: () => void;
}) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-extrabold text-[#111315]">Refer & earn</h2>
        <p className="text-sm text-[#5C6066] mt-1">
          Share your invite code with friends or shop owners. Earn 50 PortLug Coins
          for every referral.
        </p>
      </div>

      <div className="bg-[#111315] text-white rounded-2xl p-6 space-y-5">
        <div className="flex items-start gap-3">
          <Gift className="w-6 h-6 text-[#F5B800] shrink-0" />
          <div>
            <h3 className="text-lg font-extrabold">
              Invite friends, earn 50 PortLug Coins each
            </h3>
            <p className="text-xs text-[#B6BAC2] mt-1">
              Your friend gets ₹50 off their first parcel booking too.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1 px-4 h-12 rounded-xl bg-white/10 border border-white/15 flex items-center justify-between">
            <span className="text-xs text-[#B6BAC2]">Your code</span>
            <span className="text-lg font-extrabold font-mono tracking-widest text-[#F5B800]">
              {user.referralCode}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(user.referralCode);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2500);
            }}
            className="h-12 px-5 rounded-xl bg-[#F5B800] hover:bg-[#E0A800] text-[#111315] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Copy className="w-4 h-4" />
            {copied ? 'Copied' : 'Copy code'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E4E4E0] rounded-xl p-5">
          <div className="text-xs text-[#5C6066]">Friends referred</div>
          <div className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#111315]">
            {referralCount}
          </div>
        </div>
        <div className="bg-white border border-[#E4E4E0] rounded-xl p-5">
          <div className="text-xs text-[#5C6066]">Coins earned via invites</div>
          <div className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#111315]">
            {referralCount * 50}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onSimulateReferral}
        className="px-4 py-2.5 rounded-lg border border-[#E4E4E0] hover:border-[#111315] bg-white text-xs font-semibold text-[#111315] cursor-pointer"
      >
        Simulate friend signup (+50 PortLug Coins)
      </button>
    </div>
  );
}
