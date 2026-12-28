export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export interface PlacePoint {
  label: string;
  address: string;
  location: LatLngLiteral;
  placeId?: string;
}

export type VehicleId =
  | 'cargo-bike'
  | 'three-wheeler'
  | 'cargo-van'
  | 'mini-truck'
  | 'pickup-8ft'
  | 'box-truck'
  | 'open-lorry-17ft'
  | 'container-lorry-20ft'
  | 'flatbed-lorry-24ft'
  | 'multi-axle-lorry';

export type VehicleCategory = 'all' | 'express' | 'medium' | 'lorry';

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  shortName: string;
  category: Exclude<VehicleCategory, 'all'>;
  image: string;
  maxWeightKg: number;
  dimensionsFt: string;
  volumeLabel: string;
  baseFare: number;
  perKmRate: number;
  includedKm: number;
  helperFeePerPerson: number;
  etaMinBase: number;
  bestFor: string;
  examples: string[];
  accentTag: string;
}

export interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
  path: LatLngLiteral[];
}

export type TripStatus =
  | 'matching'
  | 'en_route_pickup'
  | 'arrived_pickup'
  | 'in_transit'
  | 'completed'
  | 'cancelled';

export interface TripDriver {
  name: string;
  rating: number;
  tripsCount: number;
  vehicleNumber: string;
  phone: string;
}

export type LoadConfirmedStatus = 'pending' | 'yes' | 'no';

export type LuggageCategory =
  | 'suitcases'
  | 'house-shift'
  | 'boxes-parcels'
  | 'furniture'
  | 'electronics'
  | 'commercial';

export type PaymentMethod = 'wallet' | 'upi' | 'cash';

export interface FareBreakdown {
  baseFare: number;
  distanceCharge: number;
  stopCharge: number;
  helperCharge: number;
  protectionCharge: number;
  passDiscount: number;
  couponDiscount: number;
  coinsDiscount: number;
  total: number;
}

export interface TripBooking {
  id: string;
  createdAt: string;
  scheduledFor: string | null;
  status: TripStatus;
  vehicleId: VehicleId;
  pickup: PlacePoint;
  stop: PlacePoint | null;
  drop: PlacePoint;
  distanceKm: number;
  durationMin: number;
  luggageCategory: LuggageCategory;
  helperCount: 0 | 1 | 2;
  goodsProtected: boolean;
  receiverName: string;
  receiverPhone: string;
  notes: string;
  paymentMethod: PaymentMethod;
  appliedCouponCode: string | null;
  coinsUsed: number;
  fare: FareBreakdown;
  driver: TripDriver;
  loadConfirmed: LoadConfirmedStatus;
  loadConfirmedAt?: string | null;
  liveLocation?: LiveVehicleLocation | null;
  trackingShareToken?: string | null;
  driverShareToken?: string | null;
}

export interface LiveVehicleLocation {
  lat: number;
  lng: number;
  heading?: number | null;
  speedKmh?: number | null;
  updatedAt: string;
}

export interface SavedAddress {
  id: string;
  title: string;
  kind: 'home' | 'work' | 'warehouse' | 'other';
  place: PlacePoint;
}

export interface UserProfile {
  name: string;
  phone: string;
  email: string;
  referralCode: string;
  joinedAt: string;
}

export interface WalletTransaction {
  id: string;
  title: string;
  amount: number; // positive credit, negative debit
  createdAt: string;
  method: string;
}

export interface RewardCoupon {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: 'flat' | 'percent';
  value: number;
  maxDiscount: number;
  minFare: number;
  validVehicles?: VehicleId[];
  expiresLabel: string;
}

export interface PowerPassPlan {
  id: 'lite' | 'pro';
  name: string;
  price: number;
  durationDays: number;
  distanceDiscountPct: number;
  discountScope?: 'distance' | 'ride';
  waiveStopFee: boolean;
  maxTrips: number;
  highlight: string;
  perks: string[];
}

export interface PowerPassState {
  activePlanId: 'lite' | 'pro' | null;
  activatedAt: string | null;
  expiresAt: string | null;
  tripsRemaining: number;
  totalSaved: number;
}

export interface CoinTransaction {
  id: string;
  label: string;
  coins: number; // positive earn, negative spend
  createdAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  category: 'booking' | 'reward' | 'pass' | 'safety' | 'claim' | 'account';
}

export interface ClaimRecord {
  id: string;
  tripId: string;
  issueType: 'damaged' | 'missing' | 'delay' | 'fare';
  amountClaimed: number;
  description: string;
  status: 'submitted' | 'under_review' | 'approved';
  createdAt: string;
}

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relation: string;
}

export interface SupportTicket {
  id: string;
  subject: string;
  message: string;
  createdAt: string;
  status: 'open' | 'resolved';
}

export interface UserPreferences {
  smsAlerts: boolean;
  emailReceipts: boolean;
  promoOffers: boolean;
  liveShareByDefault: boolean;
  defaultPayment: PaymentMethod;
}

export type AppTab = 'parcel' | 'fleet' | 'parcels' | 'profile';

export type ProfileSectionId =
  | 'help'
  | 'payments'
  | 'my-parcels'
  | 'safety'
  | 'refer'
  | 'rewards'
  | 'powerpass'
  | 'coins'
  | 'notifications'
  | 'claims'
  | 'settings';
