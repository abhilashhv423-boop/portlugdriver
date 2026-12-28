import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import express, {type Response} from 'express';
import {VEHICLES} from './src/data/vehicles.ts';
import {
  getOrCreateDriverProfile,
  patchDriverProfile,
  saveDriverRegistration,
  updateDriverDutyStatus,
  updateDriverGpsLocation,
} from './src/db/driverRepository.ts';
import {
  createRateLimiter,
  sameOriginGuard,
  securityHeaders,
} from './src/lib/security.ts';
import {requireAuth, type AuthRequest} from './src/middleware/auth.ts';
import type {
  DlClass,
  DriverRegistrationPayload,
  FuelType,
  VehicleId,
} from './src/types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

const ALLOWED_VEHICLES = new Set<string>(VEHICLES.map((v) => v.id));
const ALLOWED_FUELS = new Set<FuelType>(['diesel', 'petrol', 'cng', 'electric']);
const ALLOWED_DL_CLASSES = new Set<DlClass>(['MCWG', 'LMV', 'HMV', 'TRANS']);
const SAFE_IMAGE_DATA_URL_RE =
  /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_IMAGE_CHARS = 950_000;

function sendServerError(res: Response, error: unknown, fallback: string) {
  console.error(fallback, error);
  res.status(500).json({error: fallback});
}

function cleanText(raw: unknown, maxLen: number): string {
  return typeof raw === 'string' ? raw.trim().slice(0, maxLen) : '';
}

function cleanPhone(raw: unknown): string {
  const value = cleanText(raw, 32);
  if (!value) return '';
  return /^[0-9+\-\s()]{6,32}$/.test(value) ? value : '__INVALID__';
}

function cleanDate(raw: unknown): string {
  const value = cleanText(raw, 32);
  if (!value) return '';
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '__INVALID__';
}

function cleanImageDataUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > MAX_IMAGE_CHARS) return null;
  if (!SAFE_IMAGE_DATA_URL_RE.test(trimmed)) return null;
  return trimmed;
}

function validateRegistrationBody(
  body: Record<string, unknown>
): {ok: true; data: DriverRegistrationPayload} | {ok: false; error: string} {
  const fullName = cleanText(body.fullName, 80);
  const phone = cleanPhone(body.phone);
  const altPhone = cleanPhone(body.altPhone);
  const city = cleanText(body.city, 80);
  const address = cleanText(body.address, 260);
  const driverPhotoDataUrl = cleanImageDataUrl(body.driverPhotoDataUrl);

  const vehicleType = cleanText(body.vehicleType, 40) as VehicleId;
  const vehicleNumber = cleanText(body.vehicleNumber, 24).toUpperCase();
  const vehicleMakeModel = cleanText(body.vehicleMakeModel, 80);
  const yearRaw =
    body.vehicleYear === null ||
    body.vehicleYear === undefined ||
    body.vehicleYear === ''
      ? null
      : Number(body.vehicleYear);
  const vehicleCapacityKg = Math.round(Number(body.vehicleCapacityKg) || 0);
  const vehicleDimensions = cleanText(body.vehicleDimensions, 60);
  const vehicleFuelType = cleanText(body.vehicleFuelType, 20) as FuelType;
  const vehiclePhotoDataUrl = cleanImageDataUrl(body.vehiclePhotoDataUrl);

  const rcNumber = cleanText(body.rcNumber, 40).toUpperCase();
  const rcOwnerName = cleanText(body.rcOwnerName, 80);
  const rcExpiryDate = cleanDate(body.rcExpiryDate);
  const insurancePolicyNumber = cleanText(body.insurancePolicyNumber, 60).toUpperCase();
  const insuranceExpiryDate = cleanDate(body.insuranceExpiryDate);
  const rcPhotoDataUrl = cleanImageDataUrl(body.rcPhotoDataUrl);

  const dlNumber = cleanText(body.dlNumber, 40).toUpperCase();
  const dlClass = cleanText(body.dlClass, 16) as DlClass;
  const dlIssueState = cleanText(body.dlIssueState, 60);
  const dlExpiryDate = cleanDate(body.dlExpiryDate);
  const dlFrontPhotoDataUrl = cleanImageDataUrl(body.dlFrontPhotoDataUrl);
  const dlBackPhotoDataUrl = cleanImageDataUrl(body.dlBackPhotoDataUrl);

  if (fullName.length < 2) return {ok: false, error: 'Enter your full name.'};
  if (!phone || phone === '__INVALID__')
    return {ok: false, error: 'Enter a valid primary mobile number.'};
  if (altPhone === '__INVALID__')
    return {ok: false, error: 'Alternate phone number format is invalid.'};
  if (!city) return {ok: false, error: 'Enter your operating city.'};
  if (driverPhotoDataUrl === null)
    return {ok: false, error: 'Driver photo must be a valid JPG, PNG, or WebP under 900 KB.'};
  if (!driverPhotoDataUrl)
    return {ok: false, error: 'Upload your driver profile photo.'};

  if (!ALLOWED_VEHICLES.has(vehicleType))
    return {ok: false, error: 'Select a valid vehicle type.'};
  if (vehicleNumber.length < 4)
    return {ok: false, error: 'Enter your vehicle registration plate number.'};
  if (!vehicleMakeModel)
    return {ok: false, error: 'Enter your vehicle make and model.'};
  if (
    yearRaw !== null &&
    (!Number.isInteger(yearRaw) || yearRaw < 1980 || yearRaw > 2030)
  ) {
    return {ok: false, error: 'Enter a valid vehicle manufacturing year.'};
  }
  if (vehicleCapacityKg < 10 || vehicleCapacityKg > 60000)
    return {ok: false, error: 'Enter a valid load capacity in kg.'};
  if (!ALLOWED_FUELS.has(vehicleFuelType))
    return {ok: false, error: 'Select a valid fuel type.'};
  if (vehiclePhotoDataUrl === null)
    return {ok: false, error: 'Vehicle photo must be a valid JPG, PNG, or WebP under 900 KB.'};
  if (!vehiclePhotoDataUrl)
    return {ok: false, error: 'Upload a clear photo of your vehicle.'};

  if (rcNumber.length < 4)
    return {ok: false, error: 'Enter your Vehicle RC / TRTC number.'};
  if (rcExpiryDate === '__INVALID__' || insuranceExpiryDate === '__INVALID__')
    return {ok: false, error: 'Invalid RC or insurance expiry date.'};
  if (rcPhotoDataUrl === null)
    return {ok: false, error: 'RC / TRTC photo must be a valid JPG, PNG, or WebP under 900 KB.'};
  if (!rcPhotoDataUrl)
    return {ok: false, error: 'Upload a photo of your Vehicle RC / TRTC.'};

  if (dlNumber.length < 5)
    return {ok: false, error: 'Enter a valid Driving Licence number.'};
  if (!ALLOWED_DL_CLASSES.has(dlClass))
    return {ok: false, error: 'Select a valid Driving Licence class.'};
  if (!dlExpiryDate || dlExpiryDate === '__INVALID__')
    return {ok: false, error: 'Enter your Driving Licence expiry date.'};
  if (dlFrontPhotoDataUrl === null || dlBackPhotoDataUrl === null)
    return {ok: false, error: 'Driving Licence photos must be valid JPG, PNG, or WebP under 900 KB.'};
  if (!dlFrontPhotoDataUrl)
    return {ok: false, error: 'Upload the front photo of your Driving Licence.'};

  return {
    ok: true,
    data: {
      fullName,
      phone,
      altPhone,
      city,
      address,
      driverPhotoDataUrl,
      vehicleType,
      vehicleNumber,
      vehicleMakeModel,
      vehicleYear: yearRaw,
      vehicleCapacityKg,
      vehicleDimensions,
      vehicleFuelType,
      vehiclePhotoDataUrl,
      rcNumber,
      rcOwnerName,
      rcExpiryDate,
      insurancePolicyNumber,
      insuranceExpiryDate,
      rcPhotoDataUrl,
      dlNumber,
      dlClass,
      dlIssueState,
      dlExpiryDate,
      dlFrontPhotoDataUrl,
      dlBackPhotoDataUrl,
    },
  };
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(securityHeaders(isProduction));

  const apiLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 180,
    keyPrefix: 'api',
  });
  const sensitiveLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 30,
    keyPrefix: 'sensitive',
  });

  app.use('/api', apiLimiter);
  app.use('/api', sameOriginGuard);

  // Larger JSON body cap exclusively for driver document/photo uploads
  const photoJsonParser = express.json({limit: '6mb'});
  const standardJsonParser = express.json({limit: '32kb'});

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({status: 'ok', app: 'portlug-driver'});
  });

  app.get('/api/driver/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const name =
        typeof req.user!.name === 'string' && req.user!.name.trim()
          ? req.user!.name.trim()
          : email.split('@')[0] || 'Driver';
      const profile = await getOrCreateDriverProfile({uid, email, name});
      res.setHeader('Cache-Control', 'no-store');
      res.json({driver: profile});
    } catch (error) {
      sendServerError(res, error, 'Failed to load driver profile.');
    }
  });

  app.put(
    '/api/driver/register',
    requireAuth,
    sensitiveLimiter,
    photoJsonParser,
    async (req: AuthRequest, res) => {
      try {
        const uid = req.user!.uid;
        const email = req.user!.email ?? '';
        const name =
          typeof req.user!.name === 'string' && req.user!.name.trim()
            ? req.user!.name.trim()
            : email.split('@')[0] || 'Driver';
        await getOrCreateDriverProfile({uid, email, name});

        const parsed = validateRegistrationBody(
          (req.body ?? {}) as Record<string, unknown>
        );
        if (!parsed.ok) {
          res.status(400).json({error: parsed.error});
          return;
        }
        const saved = await saveDriverRegistration(uid, parsed.data);
        if (!saved) {
          res.status(404).json({error: 'Driver account not found.'});
          return;
        }
        res.setHeader('Cache-Control', 'no-store');
        res.json({ok: true, driver: saved});
      } catch (error) {
        sendServerError(res, error, 'Failed to submit driver registration.');
      }
    }
  );

  app.patch(
    '/api/driver/profile',
    requireAuth,
    sensitiveLimiter,
    photoJsonParser,
    async (req: AuthRequest, res) => {
      try {
        const body = (req.body ?? {}) as Record<string, unknown>;
        const patch: Partial<DriverRegistrationPayload> = {};

        if (body.fullName !== undefined) {
          const v = cleanText(body.fullName, 80);
          if (v.length < 2) {
            res.status(400).json({error: 'Enter a valid full name.'});
            return;
          }
          patch.fullName = v;
        }
        if (body.phone !== undefined) {
          const v = cleanPhone(body.phone);
          if (!v || v === '__INVALID__') {
            res.status(400).json({error: 'Enter a valid mobile number.'});
            return;
          }
          patch.phone = v;
        }
        if (body.altPhone !== undefined) {
          const v = cleanPhone(body.altPhone);
          if (v === '__INVALID__') {
            res.status(400).json({error: 'Alternate phone number is invalid.'});
            return;
          }
          patch.altPhone = v;
        }
        if (body.city !== undefined) patch.city = cleanText(body.city, 80);
        if (body.address !== undefined) patch.address = cleanText(body.address, 260);
        if (body.driverPhotoDataUrl !== undefined) {
          const v = cleanImageDataUrl(body.driverPhotoDataUrl);
          if (v === null) {
            res.status(400).json({error: 'Invalid driver photo format or size.'});
            return;
          }
          patch.driverPhotoDataUrl = v;
        }

        if (body.vehicleType !== undefined) {
          const v = cleanText(body.vehicleType, 40) as VehicleId;
          if (!ALLOWED_VEHICLES.has(v)) {
            res.status(400).json({error: 'Select a valid vehicle type.'});
            return;
          }
          patch.vehicleType = v;
        }
        if (body.vehicleNumber !== undefined)
          patch.vehicleNumber = cleanText(body.vehicleNumber, 24).toUpperCase();
        if (body.vehicleMakeModel !== undefined)
          patch.vehicleMakeModel = cleanText(body.vehicleMakeModel, 80);
        if (body.vehicleYear !== undefined) {
          const y =
            body.vehicleYear === null || body.vehicleYear === ''
              ? null
              : Number(body.vehicleYear);
          if (y !== null && (!Number.isInteger(y) || y < 1980 || y > 2030)) {
            res.status(400).json({error: 'Invalid vehicle year.'});
            return;
          }
          patch.vehicleYear = y;
        }
        if (body.vehicleCapacityKg !== undefined) {
          const cap = Math.round(Number(body.vehicleCapacityKg));
          if (!Number.isFinite(cap) || cap < 10 || cap > 60000) {
            res.status(400).json({error: 'Invalid load capacity.'});
            return;
          }
          patch.vehicleCapacityKg = cap;
        }
        if (body.vehicleDimensions !== undefined)
          patch.vehicleDimensions = cleanText(body.vehicleDimensions, 60);
        if (body.vehicleFuelType !== undefined) {
          const f = cleanText(body.vehicleFuelType, 20) as FuelType;
          if (!ALLOWED_FUELS.has(f)) {
            res.status(400).json({error: 'Invalid fuel type.'});
            return;
          }
          patch.vehicleFuelType = f;
        }
        if (body.vehiclePhotoDataUrl !== undefined) {
          const v = cleanImageDataUrl(body.vehiclePhotoDataUrl);
          if (v === null) {
            res.status(400).json({error: 'Invalid vehicle photo format or size.'});
            return;
          }
          patch.vehiclePhotoDataUrl = v;
        }

        if (body.rcNumber !== undefined)
          patch.rcNumber = cleanText(body.rcNumber, 40).toUpperCase();
        if (body.rcOwnerName !== undefined)
          patch.rcOwnerName = cleanText(body.rcOwnerName, 80);
        if (body.rcExpiryDate !== undefined) {
          const d = cleanDate(body.rcExpiryDate);
          if (d === '__INVALID__') {
            res.status(400).json({error: 'Invalid RC expiry date.'});
            return;
          }
          patch.rcExpiryDate = d;
        }
        if (body.insurancePolicyNumber !== undefined)
          patch.insurancePolicyNumber = cleanText(
            body.insurancePolicyNumber,
            60
          ).toUpperCase();
        if (body.insuranceExpiryDate !== undefined) {
          const d = cleanDate(body.insuranceExpiryDate);
          if (d === '__INVALID__') {
            res.status(400).json({error: 'Invalid insurance expiry date.'});
            return;
          }
          patch.insuranceExpiryDate = d;
        }
        if (body.rcPhotoDataUrl !== undefined) {
          const v = cleanImageDataUrl(body.rcPhotoDataUrl);
          if (v === null) {
            res.status(400).json({error: 'Invalid RC photo format or size.'});
            return;
          }
          patch.rcPhotoDataUrl = v;
        }

        if (body.dlNumber !== undefined)
          patch.dlNumber = cleanText(body.dlNumber, 40).toUpperCase();
        if (body.dlClass !== undefined) {
          const c = cleanText(body.dlClass, 16) as DlClass;
          if (!ALLOWED_DL_CLASSES.has(c)) {
            res.status(400).json({error: 'Invalid Driving Licence class.'});
            return;
          }
          patch.dlClass = c;
        }
        if (body.dlIssueState !== undefined)
          patch.dlIssueState = cleanText(body.dlIssueState, 60);
        if (body.dlExpiryDate !== undefined) {
          const d = cleanDate(body.dlExpiryDate);
          if (d === '__INVALID__') {
            res.status(400).json({error: 'Invalid licence expiry date.'});
            return;
          }
          patch.dlExpiryDate = d;
        }
        if (body.dlFrontPhotoDataUrl !== undefined) {
          const v = cleanImageDataUrl(body.dlFrontPhotoDataUrl);
          if (v === null) {
            res.status(400).json({error: 'Invalid DL front photo format or size.'});
            return;
          }
          patch.dlFrontPhotoDataUrl = v;
        }
        if (body.dlBackPhotoDataUrl !== undefined) {
          const v = cleanImageDataUrl(body.dlBackPhotoDataUrl);
          if (v === null) {
            res.status(400).json({error: 'Invalid DL back photo format or size.'});
            return;
          }
          patch.dlBackPhotoDataUrl = v;
        }

        const updated = await patchDriverProfile(req.user!.uid, patch);
        if (!updated) {
          res.status(404).json({error: 'Driver account not found.'});
          return;
        }
        res.setHeader('Cache-Control', 'no-store');
        res.json({ok: true, driver: updated});
      } catch (error) {
        sendServerError(res, error, 'Failed to update driver profile.');
      }
    }
  );

  app.patch(
    '/api/driver/duty',
    requireAuth,
    standardJsonParser,
    async (req: AuthRequest, res) => {
      try {
        if (typeof req.body?.isOnline !== 'boolean') {
          res.status(400).json({error: 'Online status boolean is required.'});
          return;
        }
        const updated = await updateDriverDutyStatus(
          req.user!.uid,
          req.body.isOnline
        );
        if (!updated) {
          res.status(404).json({error: 'Driver account not found.'});
          return;
        }
        res.setHeader('Cache-Control', 'no-store');
        res.json({ok: true, driver: updated});
      } catch (error) {
        sendServerError(res, error, 'Failed to update duty status.');
      }
    }
  );

  app.post(
    '/api/driver/location',
    requireAuth,
    standardJsonParser,
    async (req: AuthRequest, res) => {
      try {
        const lat = Number(req.body?.lat);
        const lng = Number(req.body?.lng);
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
        const headingRaw =
          req.body?.heading === null || req.body?.heading === undefined
            ? null
            : Number(req.body.heading);
        const speedRaw =
          req.body?.speedKmh === null || req.body?.speedKmh === undefined
            ? null
            : Number(req.body.speedKmh);

        const saved = await updateDriverGpsLocation(req.user!.uid, {
          lat,
          lng,
          heading:
            headingRaw !== null && Number.isFinite(headingRaw)
              ? ((headingRaw % 360) + 360) % 360
              : null,
          speedKmh:
            speedRaw !== null && Number.isFinite(speedRaw)
              ? Math.min(200, Math.max(0, speedRaw))
              : null,
        });
        if (!saved) {
          res.status(404).json({error: 'Driver account not found.'});
          return;
        }
        res.setHeader('Cache-Control', 'no-store');
        res.json({ok: true, liveLocation: saved});
      } catch (error) {
        sendServerError(res, error, 'Failed to update GPS location.');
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
    console.log(`PortLug Driver server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start PortLug Driver server:', err);
  process.exit(1);
});
