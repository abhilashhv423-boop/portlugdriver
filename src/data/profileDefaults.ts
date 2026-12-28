import {
  AppNotification,
  CoinTransaction,
  PowerPassPlan,
  PowerPassState,
  RewardCoupon,
  UserPreferences,
  WalletTransaction,
} from '../types';

export const REWARD_COUPONS: RewardCoupon[] = [
  {
    id: 'cpn-first',
    code: 'FIRSTHAUL',
    title: '₹50 off your first parcel',
    description: 'Valid on Cargo Bike, 3-Wheeler Loader, Mini Truck, and Box Truck.',
    discountType: 'flat',
    value: 50,
    maxDiscount: 50,
    minFare: 120,
    expiresLabel: 'Valid for 30 days',
  },
  {
    id: 'cpn-luggage',
    code: 'LUGGAGE20',
    title: '20% off airport & hostel moves',
    description: 'Save up to ₹120 on 3-Wheeler Loader and Mini Truck bookings.',
    discountType: 'percent',
    value: 20,
    maxDiscount: 120,
    minFare: 200,
    validVehicles: ['three-wheeler', 'cargo-van', 'mini-truck', 'pickup-8ft'],
    expiresLabel: 'Valid this month',
  },
  {
    id: 'cpn-truck',
    code: 'TRUCK100',
    title: '₹100 off heavy shifting & lorries',
    description: 'Applies on Pickup 8 ft, Box Truck, and all heavy lorry dispatches.',
    discountType: 'flat',
    value: 100,
    maxDiscount: 100,
    minFare: 350,
    validVehicles: [
      'mini-truck',
      'pickup-8ft',
      'box-truck',
      'open-lorry-17ft',
      'container-lorry-20ft',
      'flatbed-lorry-24ft',
      'multi-axle-lorry',
    ],
    expiresLabel: 'Valid for 15 days',
  },
];

export const POWERPASS_PLANS: PowerPassPlan[] = [
  {
    id: 'lite',
    name: 'PowerPass Lite',
    price: 200,
    durationDays: 30,
    distanceDiscountPct: 3,
    discountScope: 'ride',
    waiveStopFee: false,
    maxTrips: 10,
    highlight: 'Pay ₹200 monthly for 3% off on 10 rides',
    perks: [
      '3% discount on 10 rides per month',
    ],
  },
  {
    id: 'pro',
    name: 'PowerPass Pro',
    price: 249,
    durationDays: 30,
    distanceDiscountPct: 20,
    waiveStopFee: true,
    maxTrips: 25,
    highlight: 'Built for shops, movers & weekly freight',
    perks: [
      '20% off distance charges on 25 trips',
      'Free extra drop stop (saves ₹60 every trip)',
      'Dedicated claims resolution queue',
    ],
  },
];

export const HELP_FAQS: Array<{q: string; a: string; topic: string}> = [
  {
    topic: 'Booking',
    q: 'How is the transport fare calculated?',
    a: 'Your fare uses the real road distance from Google Maps Routes: base fare (with included km), per-km rate beyond that, plus any extra stop, loading helper, or transit cover you choose.',
  },
  {
    topic: 'Luggage',
    q: 'Can the driver help carry suitcases and boxes?',
    a: 'Yes. For 3-Wheeler Loader, Mini Truck, and Box Truck bookings you can add 1 or 2 loading helpers directly during checkout.',
  },
  {
    topic: 'Loading Check',
    q: 'How do I confirm my luggage is loaded?',
    a: 'After booking your vehicle, you will see an "Is it filled?" prompt. Tap Yes once all suitcases or boxes are loaded to start the trip, or tap No if you need more loading time.',
  },
  {
    topic: 'Claims',
    q: 'How do I claim damaged or missing luggage?',
    a: 'Open Profile → Claims, select the trip ID, describe the issue, and submit your claim. Trips with Transit Luggage Cover are covered up to ₹10,000.',
  },
  {
    topic: 'Coins & Pass',
    q: 'How do PortLug Coins and PowerPass stack?',
    a: 'PowerPass discounts distance charges automatically, and you can also redeem up to 50 PortLug Coins (₹50) plus one eligible reward coupon on the same booking.',
  },
];

export const DEFAULT_PREFERENCES: UserPreferences = {
  smsAlerts: true,
  emailReceipts: true,
  promoOffers: true,
  liveShareByDefault: true,
  defaultPayment: 'upi',
};

export const INITIAL_PASS_STATE: PowerPassState = {
  activePlanId: null,
  activatedAt: null,
  expiresAt: null,
  tripsRemaining: 0,
  totalSaved: 0,
};

export function generateReferralCode(name: string): string {
  const clean = name.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4) || 'PORT';
  const suffix = String(Math.floor(100 + Math.random() * 899));
  return `${clean}${suffix}`;
}

export function createWelcomeWalletTx(): WalletTransaction[] {
  return [
    {
      id: `wt-${Date.now()}`,
      title: 'Welcome wallet bonus',
      amount: 100,
      createdAt: new Date().toISOString(),
      method: 'PortLug Credit',
    },
  ];
}

export function createWelcomeCoinsTx(): CoinTransaction[] {
  return [
    {
      id: `ct-${Date.now()}`,
      label: 'Welcome registration bonus',
      coins: 100,
      createdAt: new Date().toISOString(),
    },
  ];
}

export function createWelcomeNotifications(name: string): AppNotification[] {
  const now = new Date().toISOString();
  return [
    {
      id: `nt-${Date.now()}-1`,
      title: `Welcome aboard, ${name.split(' ')[0] || 'Rider'}`,
      message:
        '100 PortLug Coins and ₹100 wallet credit have been added to your account.',
      createdAt: now,
      read: false,
      category: 'account',
    },
    {
      id: `nt-${Date.now()}-2`,
      title: 'Unlock PowerPass savings',
      message:
        'Activate PowerPass Lite or Pro to save up to 20% on distance charges and get free extra stops.',
      createdAt: now,
      read: false,
      category: 'pass',
    },
    {
      id: `nt-${Date.now()}-3`,
      title: '3 coupons ready in My Rewards',
      message: 'Use code FIRSTHAUL for ₹50 off your first parcel dispatch.',
      createdAt: now,
      read: true,
      category: 'reward',
    },
  ];
}

export function computeCouponDiscount(
  coupon: RewardCoupon | null,
  subtotal: number,
  vehicleId: string
): number {
  if (!coupon) return 0;
  if (subtotal < coupon.minFare) return 0;
  if (
    coupon.validVehicles &&
    coupon.validVehicles.length > 0 &&
    !coupon.validVehicles.includes(vehicleId as never)
  ) {
    return 0;
  }
  if (coupon.discountType === 'flat') {
    return Math.min(coupon.value, coupon.maxDiscount, subtotal);
  }
  return Math.min(
    Math.round((subtotal * coupon.value) / 100),
    coupon.maxDiscount,
    subtotal
  );
}
