import {
  FareBreakdown,
  LuggageCategory,
  PowerPassPlan,
  RewardCoupon,
  VehicleSpec,
} from '../types';
import {computeCouponDiscount} from './profileDefaults';

export const VEHICLES: VehicleSpec[] = [
  {
    id: 'cargo-bike',
    name: 'Cargo Bike',
    shortName: 'Bike',
    category: 'express',
    image: '/src/assets/images/vehicle_cargo_bike_1798460780000.jpg',
    maxWeightKg: 20,
    dimensionsFt: '1.5 × 1.5 × 1.5 ft',
    volumeLabel: 'Compact rack',
    baseFare: 45,
    perKmRate: 9,
    includedKm: 2,
    helperFeePerPerson: 0,
    etaMinBase: 3,
    bestFor: 'Documents, backpacks & small parcels',
    examples: ['Cabin bags', 'Laptops & monitors', 'Taped cartons', 'Urgent keys'],
    accentTag: 'Fastest city dispatch',
  },
  {
    id: 'three-wheeler',
    name: '3-Wheeler Loader',
    shortName: '3-Wheeler',
    category: 'express',
    image: '/src/assets/images/vehicle_three_wheeler_1798460783479.jpg',
    maxWeightKg: 500,
    dimensionsFt: '5.5 × 4.5 × 5 ft',
    volumeLabel: 'Open deck',
    baseFare: 160,
    perKmRate: 18,
    includedKm: 2,
    helperFeePerPerson: 150,
    etaMinBase: 5,
    bestFor: 'Airport luggage, PG moves & appliances',
    examples: ['4–8 suitcases', 'Mini fridge', 'Study desk', '10–15 moving boxes'],
    accentTag: 'Most booked for luggage',
  },
  {
    id: 'cargo-van',
    name: 'Cargo Van (Luggage)',
    shortName: 'Cargo Van',
    category: 'medium',
    image: '/src/assets/images/vehicle_cargo_van_1798461952143.jpg',
    maxWeightKg: 800,
    dimensionsFt: '6.5 × 4.8 × 4.5 ft',
    volumeLabel: 'Weatherproof van',
    baseFare: 230,
    perKmRate: 21,
    includedKm: 2,
    helperFeePerPerson: 180,
    etaMinBase: 7,
    bestFor: 'Rain-safe airport luggage, electronics & fragile cartons',
    examples: ['8–14 large suitcases', 'TV & monitors', 'Boutique stock', 'Medical kits'],
    accentTag: 'Sealed luggage transporter',
  },
  {
    id: 'mini-truck',
    name: 'Mini Truck (7 ft)',
    shortName: 'Mini Truck',
    category: 'medium',
    image: '/src/assets/images/vehicle_mini_truck_1798460783653.jpg',
    maxWeightKg: 1000,
    dimensionsFt: '7 × 4.8 × 4.8 ft',
    volumeLabel: 'Open pickup bed',
    baseFare: 260,
    perKmRate: 24,
    includedKm: 2,
    helperFeePerPerson: 220,
    etaMinBase: 8,
    bestFor: '1BHK house shifts & bulky furniture',
    examples: ['Sofa & mattress', 'Washing machine', 'Wardrobe', '25–35 boxes'],
    accentTag: 'Best for 1BHK moves',
  },
  {
    id: 'pickup-8ft',
    name: 'Pickup Truck (8 ft)',
    shortName: 'Pickup 8ft',
    category: 'medium',
    image: '/src/assets/images/vehicle_pickup_8ft_1798461952649.jpg',
    maxWeightKg: 1250,
    dimensionsFt: '8 × 5.2 × 5 ft',
    volumeLabel: 'Steel rail bed',
    baseFare: 340,
    perKmRate: 28,
    includedKm: 2,
    helperFeePerPerson: 240,
    etaMinBase: 10,
    bestFor: 'Heavy luggage trunks, hardware & 1–2BHK shifting',
    examples: ['Trunks & suitcases', 'Double bed frame', 'Tiles & hardware', '35–45 cartons'],
    accentTag: 'Extra-long utility bed',
  },
  {
    id: 'box-truck',
    name: 'Box Truck (14 ft)',
    shortName: 'Box Truck',
    category: 'lorry',
    image: '/src/assets/images/vehicle_box_truck_1798460783561.jpg',
    maxWeightKg: 2500,
    dimensionsFt: '14 × 6.5 × 6.5 ft',
    volumeLabel: 'Lockable box',
    baseFare: 720,
    perKmRate: 42,
    includedKm: 3,
    helperFeePerPerson: 350,
    etaMinBase: 14,
    bestFor: '2–3BHK moves & commercial freight',
    examples: ['Full apartment', 'Office workstations', 'Palletized stock', 'Event gear'],
    accentTag: 'Enclosed & lockable',
  },
  {
    id: 'open-lorry-17ft',
    name: 'Open Lorry (17 ft)',
    shortName: '17ft Lorry',
    category: 'lorry',
    image: '/assets/aistudio/image_bb3d1695.png',
    maxWeightKg: 4500,
    dimensionsFt: '17 × 7 × 7 ft',
    volumeLabel: 'High side-rail deck',
    baseFare: 1180,
    perKmRate: 56,
    includedKm: 5,
    helperFeePerPerson: 420,
    etaMinBase: 20,
    bestFor: 'Full house relocation, steel pipes & bulk crates',
    examples: ['3BHK household', 'Wooden crates', 'Pipes & timber', 'Wholesale market loads'],
    accentTag: 'Heavy-duty open lorry',
  },
  {
    id: 'container-lorry-20ft',
    name: 'Container Lorry (20 ft)',
    shortName: '20ft Container',
    category: 'lorry',
    image: '/src/assets/images/vehicle_container_lorry_20ft_1798461954493.jpg',
    maxWeightKg: 7000,
    dimensionsFt: '20 × 7.5 × 7.5 ft',
    volumeLabel: 'Steel container',
    baseFare: 1850,
    perKmRate: 74,
    includedKm: 5,
    helperFeePerPerson: 500,
    etaMinBase: 28,
    bestFor: 'Intercity warehouse transfers & high-value luggage',
    examples: ['Sealed pallets', 'Retail inventory', 'Commercial goods', 'Long-distance moves'],
    accentTag: 'Weather-sealed steel body',
  },
  {
    id: 'flatbed-lorry-24ft',
    name: 'Flatbed Lorry (24 ft)',
    shortName: '24ft Flatbed',
    category: 'lorry',
    image: '/src/assets/images/vehicle_flatbed_lorry_24ft_1798461954787.jpg',
    maxWeightKg: 12000,
    dimensionsFt: '24 × 8 × open ft',
    volumeLabel: 'Open flatbed',
    baseFare: 2650,
    perKmRate: 98,
    includedKm: 5,
    helperFeePerPerson: 600,
    etaMinBase: 35,
    bestFor: 'Crane-loaded pallets, machinery & oversized cargo',
    examples: ['Industrial machinery', 'Stacked pallets', 'Prefab structures', 'Heavy equipment'],
    accentTag: 'Industrial flatbed transporter',
  },
  {
    id: 'multi-axle-lorry',
    name: 'Multi-Axle Lorry (32 ft)',
    shortName: '32ft Lorry',
    category: 'lorry',
    image: '/src/assets/images/vehicle_multi_axle_lorry_1798461953962.jpg',
    maxWeightKg: 20000,
    dimensionsFt: '32 × 8 × 8.5 ft',
    volumeLabel: 'Highway trailer',
    baseFare: 4200,
    perKmRate: 135,
    includedKm: 10,
    helperFeePerPerson: 750,
    etaMinBase: 45,
    bestFor: 'Interstate full-truckload freight & bulk logistics',
    examples: ['Factory output', 'Full retail DC load', 'Interstate relocations', 'Bulk cargo'],
    accentTag: 'Long-haul highway lorry',
  },
];

export const LUGGAGE_CATEGORIES: Array<{
  id: LuggageCategory;
  label: string;
  hint: string;
}> = [
  {id: 'suitcases', label: 'Luggage & bags', hint: 'Airport & travel bags'},
  {id: 'boxes-parcels', label: 'Boxes & cartons', hint: 'Packed goods'},
  {id: 'house-shift', label: 'Household shift', hint: 'Mixed home items'},
  {id: 'furniture', label: 'Furniture', hint: 'Beds, sofas & tables'},
  {id: 'electronics', label: 'Appliances', hint: 'Fridge, TV & washer'},
  {id: 'commercial', label: 'Business stock', hint: 'Retail & crates'},
];

export const PROTECTION_FEE = 49;
export const EXTRA_STOP_FEE = 60;
export const MAX_COINS_PER_TRIP = 50;

export function getVehicleById(id: string): VehicleSpec {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[1];
}

export function calculateFare(
  vehicle: VehicleSpec,
  distanceKm: number,
  options: {
    hasStop: boolean;
    helperCount: 0 | 1 | 2;
    goodsProtected: boolean;
    activePassPlan?: PowerPassPlan | null;
    appliedCoupon?: RewardCoupon | null;
    coinsToRedeem?: number;
  }
): FareBreakdown {
  const billableKm = Math.max(0, distanceKm - vehicle.includedKm);
  const distanceCharge = Math.round(billableKm * vehicle.perKmRate);
  const rawStopCharge = options.hasStop ? EXTRA_STOP_FEE : 0;
  const passWaivesStop = Boolean(options.activePassPlan?.waiveStopFee);
  const stopCharge = passWaivesStop ? 0 : rawStopCharge;

  const helperCharge =
    vehicle.id === 'cargo-bike'
      ? 0
      : options.helperCount * vehicle.helperFeePerPerson;
  const protectionCharge = options.goodsProtected ? PROTECTION_FEE : 0;

  const subtotalBeforeDiscounts =
    vehicle.baseFare +
    distanceCharge +
    stopCharge +
    helperCharge +
    protectionCharge;

  const planDiscountPct = options.activePassPlan?.distanceDiscountPct ?? 0;
  const isRideScopePass = options.activePassPlan?.discountScope === 'ride';
  const basePassDiscount = options.activePassPlan
    ? Math.round(
        ((isRideScopePass ? subtotalBeforeDiscounts : distanceCharge) *
          planDiscountPct) /
          100
      )
    : 0;
  const stopPassDiscount = options.hasStop && passWaivesStop ? EXTRA_STOP_FEE : 0;
  const passDiscount = basePassDiscount + stopPassDiscount;

  const subtotalAfterPass = Math.max(
    0,
    subtotalBeforeDiscounts - basePassDiscount
  );

  const couponDiscount = computeCouponDiscount(
    options.appliedCoupon ?? null,
    subtotalAfterPass,
    vehicle.id
  );

  const subtotalAfterCoupon = Math.max(0, subtotalAfterPass - couponDiscount);
  const requestedCoins = Math.max(
    0,
    Math.min(MAX_COINS_PER_TRIP, options.coinsToRedeem ?? 0)
  );
  const coinsDiscount = Math.min(requestedCoins, subtotalAfterCoupon);

  const total = Math.max(0, subtotalAfterCoupon - coinsDiscount);

  return {
    baseFare: vehicle.baseFare,
    distanceCharge,
    stopCharge,
    helperCharge,
    protectionCharge,
    passDiscount,
    couponDiscount,
    coinsDiscount,
    total,
  };
}

export function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${Math.max(1, Math.round(minutes))} min`;
  }
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return mins > 0 ? `${hrs} hr ${mins} min` : `${hrs} hr`;
}

export function createDriverAssignment(vehicle: VehicleSpec) {
  const names = [
    'Rajesh Kumar',
    'Suresh Gowda',
    'Imran Shaikh',
    'Vikram Patel',
    'Deepak Verma',
    'Karthik Nair',
  ];
  const plates: Record<VehicleSpec['id'], string[]> = {
    'cargo-bike': ['KA 01 EV 4821', 'KA 05 EQ 1934', 'KA 03 EM 7702'],
    'three-wheeler': ['KA 01 AL 6042', 'KA 53 AG 2189', 'KA 04 AC 8831'],
    'cargo-van': ['KA 01 MV 3209', 'KA 03 AG 5104', 'KA 05 AB 8812'],
    'mini-truck': ['KA 01 D 9410', 'KA 02 AD 5518', 'KA 51 B 3027'],
    'pickup-8ft': ['KA 04 D 6172', 'KA 51 C 2948', 'KA 01 AG 7530'],
    'box-truck': ['KA 01 AH 4429', 'KA 52 AA 8190', 'KA 05 AF 1164'],
    'open-lorry-17ft': ['KA 01 AB 9045', 'KA 52 B 6312', 'KA 02 C 7718'],
    'container-lorry-20ft': ['KA 01 AC 5820', 'KA 51 D 1094', 'KA 53 AA 4471'],
    'flatbed-lorry-24ft': ['KA 01 AK 2289', 'KA 52 C 8840', 'KA 04 AA 6015'],
    'multi-axle-lorry': ['KA 01 AJ 7401', 'KA 51 AA 9923', 'KA 52 D 3180'],
  };
  const name = names[Math.floor(Math.random() * names.length)];
  const pool = plates[vehicle.id];
  const vehicleNumber = pool[Math.floor(Math.random() * pool.length)];
  const rating = Number((4.6 + Math.random() * 0.38).toFixed(1));
  const tripsCount = 340 + Math.floor(Math.random() * 1400);

  return {
    name,
    rating,
    tripsCount,
    vehicleNumber,
    phone: '+91 98••• ••' + String(10 + Math.floor(Math.random() * 89)),
  };
}
