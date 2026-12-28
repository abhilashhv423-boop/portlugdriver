import crypto from 'node:crypto';
import type {NextFunction, Request, Response} from 'express';
import {POWERPASS_PLANS, REWARD_COUPONS} from '../data/profileDefaults.ts';
import {
  MAX_COINS_PER_TRIP,
  VEHICLES,
  calculateFare,
} from '../data/vehicles.ts';
import type {
  LatLngLiteral,
  PlacePoint,
  PowerPassState,
  TripStatus,
  UserPreferences,
} from '../types.ts';

export const ALLOWED_VEHICLE_IDS = new Set(VEHICLES.map((v) => v.id));

export const ALLOWED_NOTIFICATION_CATEGORIES = new Set([
  'booking',
  'reward',
  'pass',
  'safety',
  'claim',
  'account',
]);

export const VALID_TRIP_STATUSES = new Set<TripStatus>([
  'matching',
  'en_route_pickup',
  'arrived_pickup',
  'in_transit',
  'completed',
  'cancelled',
]);

const ALLOWED_STATUS_TRANSITIONS: Record<TripStatus, Set<TripStatus>> = {
  matching: new Set(['matching', 'en_route_pickup', 'arrived_pickup', 'in_transit', 'cancelled']),
  en_route_pickup: new Set(['en_route_pickup', 'arrived_pickup', 'in_transit', 'cancelled']),
  arrived_pickup: new Set(['arrived_pickup', 'in_transit', 'cancelled']),
  in_transit: new Set(['in_transit', 'completed', 'cancelled']),
  completed: new Set(['completed']),
  cancelled: new Set(['cancelled']),
};

export function isValidStatusTransition(from: string, to: TripStatus): boolean {
  const allowed = ALLOWED_STATUS_TRANSITIONS[from as TripStatus];
  return allowed ? allowed.has(to) : false;
}

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function sanitizePlainObject<T = Record<string, unknown>>(
  input: unknown,
  maxDepth = 5
): T {
  if (maxDepth <= 0 || input === null || typeof input !== 'object') {
    return input as T;
  }
  if (Array.isArray(input)) {
    return input
      .slice(0, 100)
      .map((item) => sanitizePlainObject(item, maxDepth - 1)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (UNSAFE_KEYS.has(key)) continue;
    if (typeof value === 'string') {
      out[key] = value.slice(0, 1000);
    } else if (typeof value === 'number') {
      out[key] = Number.isFinite(value) ? value : 0;
    } else if (typeof value === 'boolean' || value === null) {
      out[key] = value;
    } else if (typeof value === 'object') {
      out[key] = sanitizePlainObject(value, maxDepth - 1);
    }
  }
  return out as T;
}

export function isValidId(value: unknown, maxLen = 64): value is string {
  return (
    typeof value === 'string' &&
    value.length >= 2 &&
    value.length <= maxLen &&
    /^[a-zA-Z0-9_-]+$/.test(value)
  );
}

export function isValidCoordinate(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function sanitizePlacePoint(raw: unknown): PlacePoint | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const loc = obj.location as Record<string, unknown> | undefined;
  const lat = Number(loc?.lat);
  const lng = Number(loc?.lng);
  if (!isValidCoordinate(lat, lng)) return null;
  const label =
    typeof obj.label === 'string' ? obj.label.trim().slice(0, 120) : 'Pinned location';
  const address =
    typeof obj.address === 'string' ? obj.address.trim().slice(0, 260) : '';
  const placeId =
    typeof obj.placeId === 'string' && obj.placeId.trim()
      ? obj.placeId.trim().slice(0, 160)
      : undefined;

  const cleanLocation: LatLngLiteral = {lat, lng};
  return placeId
    ? {label, address, location: cleanLocation, placeId}
    : {label, address, location: cleanLocation};
}

export function sanitizePublicPlacePoint(raw: unknown) {
  const clean = sanitizePlacePoint(raw);
  if (!clean) return null;
  return {
    label: clean.label,
    address: clean.address,
    location: clean.location,
  };
}

export function sanitizePreferences(raw: unknown): UserPreferences | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const method =
    obj.defaultPayment === 'wallet' ||
    obj.defaultPayment === 'upi' ||
    obj.defaultPayment === 'cash'
      ? obj.defaultPayment
      : 'upi';
  return {
    smsAlerts: Boolean(obj.smsAlerts),
    emailReceipts: Boolean(obj.emailReceipts),
    promoOffers: Boolean(obj.promoOffers),
    liveShareByDefault: Boolean(obj.liveShareByDefault),
    defaultPayment: method,
  };
}

export function sanitizePassState(
  raw: unknown,
  current: PowerPassState
): PowerPassState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const planId =
    obj.activePlanId === 'lite' || obj.activePlanId === 'pro'
      ? obj.activePlanId
      : obj.activePlanId === null
      ? null
      : undefined;
  if (planId === undefined) return null;

  if (planId === null) {
    return {
      activePlanId: null,
      activatedAt: null,
      expiresAt: null,
      tripsRemaining: 0,
      totalSaved: Math.max(0, Math.min(200000, current.totalSaved || 0)),
    };
  }

  const plan = POWERPASS_PLANS.find((p) => p.id === planId);
  if (!plan) return null;

  const tripsRemainingRaw = Number(obj.tripsRemaining);
  if (
    !Number.isFinite(tripsRemainingRaw) ||
    tripsRemainingRaw < 0 ||
    tripsRemainingRaw > plan.maxTrips
  ) {
    return null;
  }

  const activatedAt =
    typeof obj.activatedAt === 'string' && !Number.isNaN(Date.parse(obj.activatedAt))
      ? new Date(obj.activatedAt).toISOString()
      : new Date().toISOString();
  const expiresAt =
    typeof obj.expiresAt === 'string' && !Number.isNaN(Date.parse(obj.expiresAt))
      ? new Date(obj.expiresAt).toISOString()
      : new Date(Date.now() + plan.durationDays * 24 * 60 * 60 * 1000).toISOString();

  const savedRaw = Number(obj.totalSaved);
  const safeSaved =
    Number.isFinite(savedRaw) && savedRaw >= current.totalSaved
      ? Math.min(current.totalSaved + 5000, Math.round(savedRaw))
      : current.totalSaved;

  return {
    activePlanId: planId,
    activatedAt,
    expiresAt,
    tripsRemaining: Math.floor(tripsRemainingRaw),
    totalSaved: Math.max(0, Math.min(200000, safeSaved)),
  };
}

export function computeAuthoritativeFare(params: {
  vehicleId: string;
  distanceKm: number;
  hasStop: boolean;
  helperCount: number;
  goodsProtected: boolean;
  passState: PowerPassState | null;
  couponCode: string | null;
  requestedCoins: number;
}) {
  const vehicle = VEHICLES.find((v) => v.id === params.vehicleId);
  if (!vehicle) return null;

  const helperCount: 0 | 1 | 2 =
    vehicle.id === 'cargo-bike'
      ? 0
      : params.helperCount === 2
      ? 2
      : params.helperCount === 1
      ? 1
      : 0;

  const activePassPlan =
    params.passState?.activePlanId &&
    params.passState.tripsRemaining > 0 &&
    (!params.passState.expiresAt ||
      Date.parse(params.passState.expiresAt) > Date.now())
      ? POWERPASS_PLANS.find((p) => p.id === params.passState?.activePlanId) ?? null
      : null;

  const appliedCoupon = params.couponCode
    ? REWARD_COUPONS.find((c) => c.code === params.couponCode) ?? null
    : null;

  const safeCoins = Math.max(
    0,
    Math.min(MAX_COINS_PER_TRIP, Math.floor(Number(params.requestedCoins) || 0))
  );

  const fare = calculateFare(vehicle, params.distanceKm, {
    hasStop: params.hasStop,
    helperCount,
    goodsProtected: params.goodsProtected,
    activePassPlan,
    appliedCoupon,
    coinsToRedeem: safeCoins,
  });

  return {
    fare,
    helperCount,
    appliedCouponCode:
      fare.couponDiscount > 0 && appliedCoupon ? appliedCoupon.code : null,
  };
}

export function generateSecureReferralCode(name: string): string {
  const clean =
    name.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4) || 'PORT';
  const suffix = String(crypto.randomInt(100, 1000));
  return `${clean}${suffix}`;
}

export function generateSecureTokenHex(bytes = 16): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function securityHeaders(isProduction: boolean) {
  return (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader(
      'Permissions-Policy',
      'geolocation=(self), camera=(), microphone=(), usb=(), interest-cohort=()'
    );
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (isProduction) {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains'
      );
    }
    next();
  };
}

export function sameOriginGuard(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }
  const origin = req.headers.origin;
  if (!origin) {
    next();
    return;
  }
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const forwardedHost =
      typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0].trim().toLowerCase()
        : '';
    const host = (req.headers.host ?? '').toLowerCase();
    if (originHost === host || (forwardedHost && originHost === forwardedHost)) {
      next();
      return;
    }
    res.status(403).json({error: 'Cross-origin request blocked.'});
  } catch {
    res.status(403).json({error: 'Invalid request origin.'});
  }
}

interface RateBucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  keyPrefix: string;
}) {
  const buckets = new Map<string, RateBucket>();

  // Periodic cleanup to keep memory bounded
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets.entries()) {
      if (entry.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }, Math.max(30_000, options.windowMs));
  cleanupTimer.unref?.();

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip =
      (typeof req.ip === 'string' && req.ip) ||
      req.socket.remoteAddress ||
      'unknown';
    const key = `${options.keyPrefix}:${ip}`;
    const now = Date.now();
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      if (buckets.size > 10_000) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey) buckets.delete(oldestKey);
      }
      buckets.set(key, {count: 1, resetAt: now + options.windowMs});
      next();
      return;
    }

    if (existing.count >= options.max) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000)
      );
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Too many requests. Please slow down and try again.',
      });
      return;
    }

    existing.count += 1;
    next();
  };
}
