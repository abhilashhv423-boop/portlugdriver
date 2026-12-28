import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import express, {type Response} from 'express';
import {REWARD_COUPONS} from './src/data/profileDefaults.ts';
import {
  addClaimForUser,
  addCoinTxForUser,
  addContactForUser,
  addNotificationForUser,
  addTicketForUser,
  addWalletTxForUser,
  clearNotificationsForUser,
  deleteContactForUser,
  deleteTripForUser,
  ensureDriverShareToken,
  ensureTripShareToken,
  getDriverJobByToken,
  getSharedTripByToken,
  getTripLocationForUser,
  getUserByUid,
  loadBootstrapData,
  markNotificationReadForUser,
  resetUserHistory,
  rotateDriverShareToken,
  rotateTripShareToken,
  saveTripForUser,
  updateDriverJobLocation,
  updateDriverJobStatus,
  updateTripLocationForUser,
  updateTripStatusOrFill,
  updateUserSettings,
} from './src/db/repository.ts';
import {
  ALLOWED_NOTIFICATION_CATEGORIES,
  ALLOWED_VEHICLE_IDS,
  VALID_TRIP_STATUSES,
  computeAuthoritativeFare,
  createRateLimiter,
  isValidId,
  sameOriginGuard,
  sanitizePassState,
  sanitizePlacePoint,
  sanitizePlainObject,
  sanitizePreferences,
  securityHeaders,
} from './src/lib/security.ts';
import {requireAuth, type AuthRequest} from './src/middleware/auth.ts';
import type {PowerPassState} from './src/types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

const VALID_LOAD_STATES = new Set(['pending', 'yes', 'no']);
const VALID_ISSUE_TYPES = new Set(['damaged', 'missing', 'delay', 'fare']);
const VALID_PAYMENT_METHODS = new Set(['wallet', 'upi', 'cash']);
const ALLOWED_COUPON_CODES = new Set(REWARD_COUPONS.map((c) => c.code));

const INITIAL_PASS: PowerPassState = {
  activePlanId: null,
  activatedAt: null,
  expiresAt: null,
  tripsRemaining: 0,
  totalSaved: 0,
};

function sendServerError(res: Response, error: unknown, fallback: string) {
  console.error(fallback, error);
  res.status(500).json({error: fallback});
}

function parseJsonSafe<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(securityHeaders(isProduction));
  app.use(express.json({limit: '64kb'}));

  const apiLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 180,
    keyPrefix: 'api',
  });
  const trackLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 60,
    keyPrefix: 'track',
  });
  const sensitiveLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 25,
    keyPrefix: 'sensitive',
  });

  app.use('/api', apiLimiter);
  app.use('/api', sameOriginGuard);

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({status: 'ok'});
  });

  app.get('/api/bootstrap', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const name =
        typeof req.user!.name === 'string' && req.user!.name.trim()
          ? req.user!.name.trim()
          : email.split('@')[0] || 'Rider';

      const data = await loadBootstrapData({uid, email, name});
      res.setHeader('Cache-Control', 'no-store');
      res.json(data);
    } catch (error) {
      sendServerError(res, error, 'Failed to load account data.');
    }
  });

  app.patch(
    '/api/profile',
    requireAuth,
    sensitiveLimiter,
    async (req: AuthRequest, res) => {
      try {
        const uid = req.user!.uid;
        const body = sanitizePlainObject<Record<string, unknown>>(req.body ?? {});
        const existingUser = await getUserByUid(uid);
        if (!existingUser) {
          res.status(404).json({error: 'Account not found.'});
          return;
        }
        const updates: Parameters<typeof updateUserSettings>[1] = {};

        if (typeof body.name === 'string' && body.name.trim().length >= 1) {
          updates.name = body.name.trim().slice(0, 80);
        }
        if (typeof body.phone === 'string') {
          const cleanPhone = body.phone.trim().slice(0, 32);
          if (cleanPhone && !/^[0-9+\-\s()]{6,32}$/.test(cleanPhone)) {
            res.status(400).json({error: 'Invalid phone number format.'});
            return;
          }
          updates.phone = cleanPhone;
        }
        if (typeof body.email === 'string') {
          const cleanEmail = body.email.trim().toLowerCase().slice(0, 254);
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            res.status(400).json({error: 'Invalid email address.'});
            return;
          }
          updates.email = cleanEmail;
        }
        if (body.preferences !== undefined) {
          const cleanPrefs = sanitizePreferences(body.preferences);
          if (!cleanPrefs) {
            res.status(400).json({error: 'Invalid preferences payload.'});
            return;
          }
          updates.preferencesJson = JSON.stringify(cleanPrefs);
        }
        if (body.passState !== undefined) {
          const currentPass = parseJsonSafe<PowerPassState>(
            existingUser.passStateJson,
            INITIAL_PASS
          );
          const cleanPass = sanitizePassState(body.passState, currentPass);
          if (!cleanPass) {
            res.status(400).json({error: 'Invalid PowerPass update.'});
            return;
          }
          updates.passStateJson = JSON.stringify(cleanPass);
        }
        if (body.appliedCouponCode !== undefined) {
          if (body.appliedCouponCode === null) {
            updates.appliedCouponCode = null;
          } else if (
            typeof body.appliedCouponCode === 'string' &&
            ALLOWED_COUPON_CODES.has(body.appliedCouponCode.trim().toUpperCase())
          ) {
            updates.appliedCouponCode = body.appliedCouponCode
              .trim()
              .toUpperCase();
          } else {
            res.status(400).json({error: 'Unknown coupon code.'});
            return;
          }
        }
        if (typeof body.autoRedeemCoins === 'boolean') {
          updates.autoRedeemCoins = body.autoRedeemCoins;
        }
        if (body.referralCount !== undefined) {
          const nextCount = Number(body.referralCount);
          if (
            !Number.isFinite(nextCount) ||
            !Number.isInteger(nextCount) ||
            nextCount < 0 ||
            nextCount > existingUser.referralCount + 1
          ) {
            res.status(400).json({error: 'Invalid referral count update.'});
            return;
          }
          updates.referralCount = nextCount;
        }

        await updateUserSettings(uid, updates);
        res.json({ok: true});
      } catch (error) {
        sendServerError(res, error, 'Failed to update profile.');
      }
    }
  );

  app.post(
    '/api/trips',
    requireAuth,
    sensitiveLimiter,
    async (req: AuthRequest, res) => {
      try {
        const uid = req.user!.uid;
        const body = sanitizePlainObject<Record<string, unknown>>(req.body ?? {});
        const id = typeof body.id === 'string' ? body.id.trim() : '';
        if (!isValidId(id, 40)) {
          res.status(400).json({error: 'Invalid booking ID.'});
          return;
        }
        const status =
          typeof body.status === 'string' &&
          VALID_TRIP_STATUSES.has(body.status as never) &&
          body.status !== 'completed'
            ? body.status
            : 'matching';
        const vehicleId =
          typeof body.vehicleId === 'string' ? body.vehicleId.trim() : '';
        if (!ALLOWED_VEHICLE_IDS.has(vehicleId as never)) {
          res.status(400).json({error: 'Unsupported vehicle type.'});
          return;
        }
        const loadConfirmedRaw =
          typeof body.loadConfirmed === 'string' &&
          VALID_LOAD_STATES.has(body.loadConfirmed)
            ? (body.loadConfirmed as 'pending' | 'yes' | 'no')
            : 'pending';
        const distanceKm = Number(body.distanceKm);
        const durationMin = Number(body.durationMin);
        const paymentMethod =
          typeof body.paymentMethod === 'string' &&
          VALID_PAYMENT_METHODS.has(body.paymentMethod)
            ? body.paymentMethod
            : 'upi';

        const pickup = sanitizePlacePoint(body.pickup);
        const stop = body.stop ? sanitizePlacePoint(body.stop) : null;
        const drop = sanitizePlacePoint(body.drop);

        if (
          !pickup ||
          !drop ||
          !Number.isFinite(distanceKm) ||
          distanceKm < 0.1 ||
          distanceKm > 5000 ||
          !Number.isFinite(durationMin) ||
          durationMin < 1 ||
          durationMin > 10080
        ) {
          res.status(400).json({error: 'Invalid trip route details.'});
          return;
        }

        const userRow = await getUserByUid(uid);
        if (!userRow) {
          res.status(404).json({error: 'Account not found.'});
          return;
        }

        const passState = parseJsonSafe<PowerPassState>(
          userRow.passStateJson,
          INITIAL_PASS
        );
        const couponCandidate =
          typeof body.appliedCouponCode === 'string'
            ? body.appliedCouponCode.trim().toUpperCase()
            : userRow.appliedCouponCode;
        const couponCode =
          couponCandidate && ALLOWED_COUPON_CODES.has(couponCandidate)
            ? couponCandidate
            : null;

        const computed = computeAuthoritativeFare({
          vehicleId,
          distanceKm,
          hasStop: Boolean(stop),
          helperCount: Number(body.helperCount) || 0,
          goodsProtected: Boolean(body.goodsProtected),
          passState,
          couponCode,
          requestedCoins: Number(body.coinsUsed) || 0,
        });
        if (!computed) {
          res.status(400).json({error: 'Could not compute fare.'});
          return;
        }

        const rawDriver = (body.driver ?? {}) as Record<string, unknown>;
        const safeDriver = {
          name:
            typeof rawDriver.name === 'string'
              ? rawDriver.name.trim().slice(0, 80)
              : 'Assigned partner',
          rating:
            typeof rawDriver.rating === 'number' &&
            Number.isFinite(rawDriver.rating)
              ? Math.min(5, Math.max(1, rawDriver.rating))
              : 4.8,
          tripsCount:
            typeof rawDriver.tripsCount === 'number' &&
            Number.isFinite(rawDriver.tripsCount)
              ? Math.max(0, Math.floor(rawDriver.tripsCount))
              : 500,
          vehicleNumber:
            typeof rawDriver.vehicleNumber === 'string'
              ? rawDriver.vehicleNumber.trim().slice(0, 32)
              : '',
          phone:
            typeof rawDriver.phone === 'string'
              ? rawDriver.phone.trim().slice(0, 32)
              : '',
        };

        const safePayload = {
          id,
          createdAt: new Date().toISOString(),
          scheduledFor:
            typeof body.scheduledFor === 'string' &&
            !Number.isNaN(Date.parse(body.scheduledFor))
              ? new Date(body.scheduledFor).toISOString()
              : null,
          status,
          vehicleId,
          pickup,
          stop,
          drop,
          distanceKm,
          durationMin,
          luggageCategory:
            typeof body.luggageCategory === 'string'
              ? body.luggageCategory.trim().slice(0, 32)
              : 'suitcases',
          helperCount: computed.helperCount,
          goodsProtected: Boolean(body.goodsProtected),
          receiverName:
            typeof body.receiverName === 'string'
              ? body.receiverName.trim().slice(0, 80)
              : '',
          receiverPhone:
            typeof body.receiverPhone === 'string'
              ? body.receiverPhone.trim().slice(0, 32)
              : '',
          notes:
            typeof body.notes === 'string' ? body.notes.trim().slice(0, 400) : '',
          paymentMethod,
          appliedCouponCode: computed.appliedCouponCode,
          coinsUsed: computed.fare.coinsDiscount,
          fare: computed.fare,
          driver: safeDriver,
          loadConfirmed: loadConfirmedRaw,
          loadConfirmedAt: null,
        };

        const result = await saveTripForUser(uid, {
          id,
          status,
          vehicleId,
          loadConfirmed: loadConfirmedRaw,
          loadConfirmedAt: null,
          distanceKm,
          durationMin,
          totalFare: computed.fare.total,
          paymentMethod,
          payload: safePayload,
        });

        if (result.conflict) {
          res.status(409).json({error: 'Booking ID already exists.'});
          return;
        }

        res.status(201).json({
          ok: true,
          id,
          fare: computed.fare,
          trackingShareToken: result.trackingShareToken,
          driverShareToken: result.driverShareToken,
        });
      } catch (error) {
        sendServerError(res, error, 'Failed to save booking.');
      }
    }
  );

  app.get(
    '/api/trips/:id/location',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        const tripId = req.params.id?.trim();
        if (!isValidId(tripId, 40)) {
          res.status(400).json({error: 'Valid trip ID is required.'});
          return;
        }
        const data = await getTripLocationForUser(req.user!.uid, tripId);
        if (!data) {
          res.status(404).json({error: 'Trip not found.'});
          return;
        }
        res.setHeader('Cache-Control', 'no-store');
        res.json(data);
      } catch (error) {
        sendServerError(res, error, 'Failed to fetch live vehicle location.');
      }
    }
  );

  app.post(
    '/api/trips/:id/location',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        const tripId = req.params.id?.trim();
        if (!isValidId(tripId, 40)) {
          res.status(400).json({error: 'Valid trip ID is required.'});
          return;
        }
        const body = req.body ?? {};
        const lat = Number(body.lat);
        const lng = Number(body.lng);
        if (
          !Number.isFinite(lat) ||
          !Number.isFinite(lng) ||
          lat < -90 ||
          lat > 90 ||
          lng < -180 ||
          lng > 180
        ) {
          res.status(400).json({error: 'Valid GPS coordinates are required.'});
          return;
        }
        const heading =
          body.heading === null || body.heading === undefined
            ? null
            : Number(body.heading);
        const speedKmh =
          body.speedKmh === null || body.speedKmh === undefined
            ? null
            : Number(body.speedKmh);

        const saved = await updateTripLocationForUser(req.user!.uid, tripId, {
          lat,
          lng,
          heading:
            heading !== null && Number.isFinite(heading)
              ? ((heading % 360) + 360) % 360
              : null,
          speedKmh:
            speedKmh !== null && Number.isFinite(speedKmh)
              ? Math.min(200, Math.max(0, speedKmh))
              : null,
        });

        if (!saved) {
          res.status(404).json({error: 'Trip not found.'});
          return;
        }
        res.json({ok: true, liveLocation: saved});
      } catch (error) {
        sendServerError(res, error, 'Failed to update live vehicle location.');
      }
    }
  );

  app.post(
    '/api/trips/:id/share-token',
    requireAuth,
    sensitiveLimiter,
    async (req: AuthRequest, res) => {
      try {
        const tripId = req.params.id?.trim();
        if (!isValidId(tripId, 40)) {
          res.status(400).json({error: 'Valid trip ID is required.'});
          return;
        }
        const token = await ensureTripShareToken(req.user!.uid, tripId);
        if (!token) {
          res.status(404).json({error: 'Trip not found.'});
          return;
        }
        res.setHeader('Cache-Control', 'no-store');
        res.json({trackingShareToken: token});
      } catch (error) {
        sendServerError(res, error, 'Failed to generate tracking link.');
      }
    }
  );

  app.post(
    '/api/trips/:id/rotate-share-token',
    requireAuth,
    sensitiveLimiter,
    async (req: AuthRequest, res) => {
      try {
        const tripId = req.params.id?.trim();
        if (!isValidId(tripId, 40)) {
          res.status(400).json({error: 'Valid trip ID is required.'});
          return;
        }
        const token = await rotateTripShareToken(req.user!.uid, tripId);
        if (!token) {
          res.status(404).json({error: 'Trip not found.'});
          return;
        }
        res.setHeader('Cache-Control', 'no-store');
        res.json({trackingShareToken: token});
      } catch (error) {
        sendServerError(res, error, 'Failed to rotate tracking link.');
      }
    }
  );

  // Public non-PII live phone tracker endpoint (no email, phone, wallet, or fare returned)
  app.get('/api/track/:token', trackLimiter, async (req, res) => {
    try {
      const token = req.params.token?.trim() ?? '';
      if (!/^[a-f0-9]{32}$/.test(token)) {
        res.status(400).json({error: 'Invalid tracking link.'});
        return;
      }
      const shared = await getSharedTripByToken(token);
      if (!shared) {
        res.status(404).json({error: 'Tracking link not found or expired.'});
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.json(shared);
    } catch (error) {
      sendServerError(res, error, 'Failed to load live tracking data.');
    }
  });

  app.post(
    '/api/trips/:id/driver-token',
    requireAuth,
    sensitiveLimiter,
    async (req: AuthRequest, res) => {
      try {
        const tripId = req.params.id?.trim();
        if (!isValidId(tripId, 40)) {
          res.status(400).json({error: 'Valid trip ID is required.'});
          return;
        }
        const token = await ensureDriverShareToken(req.user!.uid, tripId);
        if (!token) {
          res.status(404).json({error: 'Trip not found.'});
          return;
        }
        res.setHeader('Cache-Control', 'no-store');
        res.json({driverShareToken: token});
      } catch (error) {
        sendServerError(res, error, 'Failed to generate driver link.');
      }
    }
  );

  app.post(
    '/api/trips/:id/rotate-driver-token',
    requireAuth,
    sensitiveLimiter,
    async (req: AuthRequest, res) => {
      try {
        const tripId = req.params.id?.trim();
        if (!isValidId(tripId, 40)) {
          res.status(400).json({error: 'Valid trip ID is required.'});
          return;
        }
        const token = await rotateDriverShareToken(req.user!.uid, tripId);
        if (!token) {
          res.status(404).json({error: 'Trip not found.'});
          return;
        }
        res.setHeader('Cache-Control', 'no-store');
        res.json({driverShareToken: token});
      } catch (error) {
        sendServerError(res, error, 'Failed to rotate driver link.');
      }
    }
  );

  // Private assigned driver dispatch routes (separate CSPRNG token from public tracking link)
  app.get('/api/driver/:token', trackLimiter, async (req, res) => {
    try {
      const token = req.params.token?.trim() ?? '';
      if (!/^[a-f0-9]{32}$/.test(token)) {
        res.status(400).json({error: 'Invalid driver link.'});
        return;
      }
      const job = await getDriverJobByToken(token);
      if (!job) {
        res.status(404).json({error: 'Driver job link not found or expired.'});
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.json(job);
    } catch (error) {
      sendServerError(res, error, 'Failed to load driver job details.');
    }
  });

  app.post('/api/driver/:token/location', async (req, res) => {
    try {
      const token = req.params.token?.trim() ?? '';
      if (!/^[a-f0-9]{32}$/.test(token)) {
        res.status(400).json({error: 'Invalid driver link.'});
        return;
      }
      const body = req.body ?? {};
      const lat = Number(body.lat);
      const lng = Number(body.lng);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        res.status(400).json({error: 'Valid GPS coordinates are required.'});
        return;
      }
      const heading =
        body.heading === null || body.heading === undefined
          ? null
          : Number(body.heading);
      const speedKmh =
        body.speedKmh === null || body.speedKmh === undefined
          ? null
          : Number(body.speedKmh);

      const result = await updateDriverJobLocation(token, {
        lat,
        lng,
        heading:
          heading !== null && Number.isFinite(heading)
            ? ((heading % 360) + 360) % 360
            : null,
        speedKmh:
          speedKmh !== null && Number.isFinite(speedKmh)
            ? Math.min(200, Math.max(0, speedKmh))
            : null,
      });

      if ('notFound' in result) {
        res.status(404).json({error: 'Driver job link not found.'});
        return;
      }
      if ('closed' in result) {
        res.status(409).json({error: 'This trip is already closed.'});
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json({ok: true, liveLocation: result.liveLocation});
    } catch (error) {
      sendServerError(res, error, 'Failed to update driver GPS location.');
    }
  });

  app.patch(
    '/api/driver/:token/status',
    sensitiveLimiter,
    async (req, res) => {
      try {
        const token = req.params.token?.trim() ?? '';
        if (!/^[a-f0-9]{32}$/.test(token)) {
          res.status(400).json({error: 'Invalid driver link.'});
          return;
        }
        const nextStatus =
          typeof req.body?.status === 'string' &&
          VALID_TRIP_STATUSES.has(req.body.status as never)
            ? (req.body.status as
                | 'matching'
                | 'en_route_pickup'
                | 'arrived_pickup'
                | 'in_transit'
                | 'completed'
                | 'cancelled')
            : null;
        if (!nextStatus) {
          res.status(400).json({error: 'Valid trip status is required.'});
          return;
        }
        const result = await updateDriverJobStatus(token, nextStatus);
        if ('notFound' in result) {
          res.status(404).json({error: 'Driver job link not found.'});
          return;
        }
        if ('closed' in result) {
          res.status(409).json({error: 'This trip is already closed.'});
          return;
        }
        if ('invalidTransition' in result) {
          res.status(409).json({error: 'Invalid trip status step.'});
          return;
        }
        res.setHeader('Cache-Control', 'no-store');
        res.json({ok: true, status: result.status});
      } catch (error) {
        sendServerError(res, error, 'Failed to update trip status.');
      }
    }
  );

  app.patch('/api/trips/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const tripId = req.params.id?.trim();
      if (!isValidId(tripId, 40)) {
        res.status(400).json({error: 'Valid trip ID is required.'});
        return;
      }
      const body = sanitizePlainObject<Record<string, unknown>>(req.body ?? {});
      const status =
        typeof body.status === 'string' &&
        VALID_TRIP_STATUSES.has(body.status as never)
          ? body.status
          : undefined;
      const loadConfirmed =
        typeof body.loadConfirmed === 'string' &&
        VALID_LOAD_STATES.has(body.loadConfirmed)
          ? (body.loadConfirmed as 'pending' | 'yes' | 'no')
          : undefined;

      const updated = await updateTripStatusOrFill(uid, tripId, {
        status,
        loadConfirmed,
        payload:
          body.payload && typeof body.payload === 'object'
            ? (body.payload as Record<string, unknown>)
            : undefined,
      });

      if (!updated) {
        res.status(404).json({error: 'Trip not found.'});
        return;
      }
      if ('invalidTransition' in updated) {
        res.status(409).json({error: 'Invalid trip status transition.'});
        return;
      }
      res.json({
        ok: true,
        status: updated.status,
        loadConfirmed: updated.loadConfirmed,
        loadConfirmedAt: updated.loadConfirmedAt
          ? updated.loadConfirmedAt.toISOString()
          : null,
      });
    } catch (error) {
      sendServerError(res, error, 'Failed to update trip.');
    }
  });

  app.delete('/api/trips/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const tripId = req.params.id?.trim();
      if (!isValidId(tripId, 40)) {
        res.status(400).json({error: 'Valid trip ID is required.'});
        return;
      }
      await deleteTripForUser(uid, tripId);
      res.json({ok: true});
    } catch (error) {
      sendServerError(res, error, 'Failed to delete trip.');
    }
  });

  app.post(
    '/api/wallet',
    requireAuth,
    sensitiveLimiter,
    async (req: AuthRequest, res) => {
      try {
        const uid = req.user!.uid;
        const body = sanitizePlainObject<Record<string, unknown>>(req.body ?? {});
        const id = typeof body.id === 'string' ? body.id.trim() : '';
        const title =
          typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
        const amount = Number(body.amount);
        const method =
          typeof body.method === 'string' ? body.method.trim().slice(0, 64) : '';
        if (
          !isValidId(id, 64) ||
          !title ||
          !method ||
          !Number.isFinite(amount) ||
          amount === 0 ||
          amount < -500000 ||
          amount > 50000
        ) {
          res.status(400).json({error: 'Invalid wallet transaction.'});
          return;
        }
        const result = await addWalletTxForUser(uid, {id, title, amount, method});
        if (!result.ok && result.insufficientBalance) {
          res.status(400).json({error: 'Insufficient wallet balance.'});
          return;
        }
        res.status(201).json({ok: true});
      } catch (error) {
        sendServerError(res, error, 'Failed to save wallet transaction.');
      }
    }
  );

  app.post(
    '/api/coins',
    requireAuth,
    sensitiveLimiter,
    async (req: AuthRequest, res) => {
      try {
        const uid = req.user!.uid;
        const body = sanitizePlainObject<Record<string, unknown>>(req.body ?? {});
        const id = typeof body.id === 'string' ? body.id.trim() : '';
        const label =
          typeof body.label === 'string' ? body.label.trim().slice(0, 120) : '';
        const coins = Number(body.coins);
        if (
          !isValidId(id, 64) ||
          !label ||
          !Number.isFinite(coins) ||
          coins === 0 ||
          coins < -50 ||
          coins > 100
        ) {
          res.status(400).json({error: 'Invalid coin transaction.'});
          return;
        }
        const result = await addCoinTxForUser(uid, {id, label, coins});
        if (!result.ok && result.insufficientCoins) {
          res.status(400).json({error: 'Insufficient coin balance.'});
          return;
        }
        res.status(201).json({ok: true});
      } catch (error) {
        sendServerError(res, error, 'Failed to save coin transaction.');
      }
    }
  );

  app.post('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const body = sanitizePlainObject<Record<string, unknown>>(req.body ?? {});
      const id = typeof body.id === 'string' ? body.id.trim() : '';
      const title =
        typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
      const message =
        typeof body.message === 'string' ? body.message.trim().slice(0, 400) : '';
      const rawCat =
        typeof body.category === 'string' ? body.category.trim() : 'account';
      const category = ALLOWED_NOTIFICATION_CATEGORIES.has(rawCat)
        ? rawCat
        : 'account';
      if (!isValidId(id, 64) || !title || !message) {
        res.status(400).json({error: 'Invalid notification.'});
        return;
      }
      await addNotificationForUser(uid, {
        id,
        title,
        message,
        category,
        read: Boolean(body.read),
      });
      res.status(201).json({ok: true});
    } catch (error) {
      sendServerError(res, error, 'Failed to save notification.');
    }
  });

  app.patch(
    '/api/notifications/read',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        const uid = req.user!.uid;
        const notifId =
          typeof req.body?.id === 'string' ? req.body.id.trim() : undefined;
        if (notifId !== undefined && !isValidId(notifId, 64)) {
          res.status(400).json({error: 'Invalid notification ID.'});
          return;
        }
        await markNotificationReadForUser(uid, notifId);
        res.json({ok: true});
      } catch (error) {
        sendServerError(res, error, 'Failed to update notifications.');
      }
    }
  );

  app.delete(
    '/api/notifications',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        await clearNotificationsForUser(req.user!.uid);
        res.json({ok: true});
      } catch (error) {
        sendServerError(res, error, 'Failed to clear notifications.');
      }
    }
  );

  app.post(
    '/api/claims',
    requireAuth,
    sensitiveLimiter,
    async (req: AuthRequest, res) => {
      try {
        const uid = req.user!.uid;
        const body = sanitizePlainObject<Record<string, unknown>>(req.body ?? {});
        const id = typeof body.id === 'string' ? body.id.trim() : '';
        const tripId = typeof body.tripId === 'string' ? body.tripId.trim() : '';
        const issueType =
          typeof body.issueType === 'string' &&
          VALID_ISSUE_TYPES.has(body.issueType)
            ? body.issueType
            : 'damaged';
        const amountClaimed = Number(body.amountClaimed);
        const description =
          typeof body.description === 'string'
            ? body.description.trim().slice(0, 600)
            : '';
        if (
          !isValidId(id, 64) ||
          !isValidId(tripId, 40) ||
          !description ||
          !Number.isFinite(amountClaimed) ||
          amountClaimed < 0 ||
          amountClaimed > 10000
        ) {
          res.status(400).json({error: 'Invalid claim submission.'});
          return;
        }
        const result = await addClaimForUser(uid, {
          id,
          tripId,
          issueType,
          amountClaimed,
          description,
          status: 'under_review',
        });
        if (!result.ok && result.tripNotFound) {
          res.status(404).json({error: 'Trip not found for this account.'});
          return;
        }
        res.status(201).json({ok: true});
      } catch (error) {
        sendServerError(res, error, 'Failed to save claim.');
      }
    }
  );

  app.post('/api/contacts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const body = sanitizePlainObject<Record<string, unknown>>(req.body ?? {});
      const id = typeof body.id === 'string' ? body.id.trim() : '';
      const name =
        typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
      const phone =
        typeof body.phone === 'string' ? body.phone.trim().slice(0, 32) : '';
      const relation =
        typeof body.relation === 'string'
          ? body.relation.trim().slice(0, 40)
          : 'Contact';
      if (
        !isValidId(id, 64) ||
        !name ||
        !phone ||
        !/^[0-9+\-\s()]{6,32}$/.test(phone)
      ) {
        res.status(400).json({error: 'Invalid contact details.'});
        return;
      }
      await addContactForUser(uid, {id, name, phone, relation});
      res.status(201).json({ok: true});
    } catch (error) {
      sendServerError(res, error, 'Failed to save emergency contact.');
    }
  });

  app.delete(
    '/api/contacts/:id',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        const contactId = req.params.id?.trim();
        if (!isValidId(contactId, 64)) {
          res.status(400).json({error: 'Valid contact ID is required.'});
          return;
        }
        await deleteContactForUser(req.user!.uid, contactId);
        res.json({ok: true});
      } catch (error) {
        sendServerError(res, error, 'Failed to delete emergency contact.');
      }
    }
  );

  app.post(
    '/api/tickets',
    requireAuth,
    sensitiveLimiter,
    async (req: AuthRequest, res) => {
      try {
        const uid = req.user!.uid;
        const body = sanitizePlainObject<Record<string, unknown>>(req.body ?? {});
        const id = typeof body.id === 'string' ? body.id.trim() : '';
        const subject =
          typeof body.subject === 'string'
            ? body.subject.trim().slice(0, 140)
            : '';
        const message =
          typeof body.message === 'string'
            ? body.message.trim().slice(0, 1000)
            : '';
        if (!isValidId(id, 64) || !subject || !message) {
          res.status(400).json({error: 'Invalid support ticket.'});
          return;
        }
        await addTicketForUser(uid, {id, subject, message, status: 'open'});
        res.status(201).json({ok: true});
      } catch (error) {
        sendServerError(res, error, 'Failed to save support ticket.');
      }
    }
  );

  app.post(
    '/api/reset-history',
    requireAuth,
    sensitiveLimiter,
    async (req: AuthRequest, res) => {
      try {
        await resetUserHistory(req.user!.uid);
        res.json({ok: true});
      } catch (error) {
        sendServerError(res, error, 'Failed to reset history.');
      }
    }
  );

  app.all('/api/*', (_req, res) => {
    res.status(404).json({error: 'API endpoint not found.'});
  });

  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath, {dotfiles: 'deny'}));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PortLug server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start PortLug server:', err);
  process.exit(1);
});
