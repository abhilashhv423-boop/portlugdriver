import crypto from 'node:crypto';
import {eq} from 'drizzle-orm';
import {db} from './index.ts';
import {driverProfiles} from './schema.ts';
import type {
  DlClass,
  DriverProfile,
  DriverRegistrationPayload,
  FuelType,
  VehicleId,
  VerificationStatus,
} from '../types.ts';

function generateDriverCode(): string {
  return `PLD-${crypto.randomInt(100000, 1000000)}`;
}

function mapDriverRow(row: typeof driverProfiles.$inferSelect): DriverProfile {
  return {
    uid: row.uid,
    driverCode: row.driverCode,
    fullName: row.fullName,
    phone: row.phone,
    altPhone: row.altPhone,
    email: row.email,
    city: row.city,
    address: row.address,
    driverPhotoDataUrl: row.driverPhotoDataUrl,

    vehicleType: row.vehicleType as VehicleId,
    vehicleNumber: row.vehicleNumber,
    vehicleMakeModel: row.vehicleMakeModel,
    vehicleYear: row.vehicleYear,
    vehicleCapacityKg: row.vehicleCapacityKg,
    vehicleDimensions: row.vehicleDimensions,
    vehicleFuelType: row.vehicleFuelType as FuelType,
    vehiclePhotoDataUrl: row.vehiclePhotoDataUrl,

    rcNumber: row.rcNumber,
    rcOwnerName: row.rcOwnerName,
    rcExpiryDate: row.rcExpiryDate,
    insurancePolicyNumber: row.insurancePolicyNumber,
    insuranceExpiryDate: row.insuranceExpiryDate,
    rcPhotoDataUrl: row.rcPhotoDataUrl,

    dlNumber: row.dlNumber,
    dlClass: row.dlClass as DlClass,
    dlIssueState: row.dlIssueState,
    dlExpiryDate: row.dlExpiryDate,
    dlFrontPhotoDataUrl: row.dlFrontPhotoDataUrl,
    dlBackPhotoDataUrl: row.dlBackPhotoDataUrl,

    onboardingCompleted: row.onboardingCompleted,
    verificationStatus: row.verificationStatus as VerificationStatus,
    isOnline: row.isOnline,
    liveLocation:
      typeof row.currentLat === 'number' &&
      typeof row.currentLng === 'number' &&
      row.locationUpdatedAt
        ? {
            lat: row.currentLat,
            lng: row.currentLng,
            heading: row.currentHeading,
            speedKmh: row.currentSpeedKmh,
            updatedAt: row.locationUpdatedAt.toISOString(),
          }
        : null,
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getOrCreateDriverProfile(params: {
  uid: string;
  email: string;
  name: string;
}): Promise<DriverProfile> {
  const safeEmail = params.email.trim().toLowerCase();
  const safeName = params.name.trim() || safeEmail.split('@')[0] || 'Driver';

  const existing = await db
    .select()
    .from(driverProfiles)
    .where(eq(driverProfiles.uid, params.uid))
    .limit(1);

  if (existing[0]) {
    const needsEmailUpdate = existing[0].email !== safeEmail;
    const needsVerifyUpgrade =
      existing[0].onboardingCompleted &&
      existing[0].verificationStatus === 'pending_verification';
    if (needsEmailUpdate || needsVerifyUpgrade) {
      const updated = await db
        .update(driverProfiles)
        .set({
          ...(needsEmailUpdate ? {email: safeEmail} : {}),
          ...(needsVerifyUpgrade ? {verificationStatus: 'verified'} : {}),
          updatedAt: new Date(),
        })
        .where(eq(driverProfiles.uid, params.uid))
        .returning();
      return mapDriverRow(updated[0] ?? existing[0]);
    }
    return mapDriverRow(existing[0]);
  }

  const inserted = await db
    .insert(driverProfiles)
    .values({
      uid: params.uid,
      driverCode: generateDriverCode(),
      fullName: safeName,
      email: safeEmail,
      onboardingCompleted: false,
      verificationStatus: 'draft',
      isOnline: false,
    })
    .onConflictDoNothing({target: driverProfiles.uid})
    .returning();

  if (inserted[0]) {
    return mapDriverRow(inserted[0]);
  }

  const retry = await db
    .select()
    .from(driverProfiles)
    .where(eq(driverProfiles.uid, params.uid))
    .limit(1);
  if (!retry[0]) throw new Error('Unable to initialize driver profile.');
  return mapDriverRow(retry[0]);
}

export async function saveDriverRegistration(
  uid: string,
  payload: DriverRegistrationPayload
): Promise<DriverProfile | null> {
  const now = new Date();
  const updated = await db
    .update(driverProfiles)
    .set({
      fullName: payload.fullName,
      phone: payload.phone,
      altPhone: payload.altPhone,
      city: payload.city,
      address: payload.address,
      driverPhotoDataUrl: payload.driverPhotoDataUrl,

      vehicleType: payload.vehicleType,
      vehicleNumber: payload.vehicleNumber,
      vehicleMakeModel: payload.vehicleMakeModel,
      vehicleYear: payload.vehicleYear,
      vehicleCapacityKg: payload.vehicleCapacityKg,
      vehicleDimensions: payload.vehicleDimensions,
      vehicleFuelType: payload.vehicleFuelType,
      vehiclePhotoDataUrl: payload.vehiclePhotoDataUrl,

      rcNumber: payload.rcNumber,
      rcOwnerName: payload.rcOwnerName,
      rcExpiryDate: payload.rcExpiryDate,
      insurancePolicyNumber: payload.insurancePolicyNumber,
      insuranceExpiryDate: payload.insuranceExpiryDate,
      rcPhotoDataUrl: payload.rcPhotoDataUrl,

      dlNumber: payload.dlNumber,
      dlClass: payload.dlClass,
      dlIssueState: payload.dlIssueState,
      dlExpiryDate: payload.dlExpiryDate,
      dlFrontPhotoDataUrl: payload.dlFrontPhotoDataUrl,
      dlBackPhotoDataUrl: payload.dlBackPhotoDataUrl,

      onboardingCompleted: true,
      verificationStatus: 'verified',
      submittedAt: now,
      updatedAt: now,
    })
    .where(eq(driverProfiles.uid, uid))
    .returning();

  return updated[0] ? mapDriverRow(updated[0]) : null;
}

export async function patchDriverProfile(
  uid: string,
  patch: Partial<DriverRegistrationPayload>
): Promise<DriverProfile | null> {
  const updates: Record<string, unknown> = {updatedAt: new Date()};
  const allowedKeys: Array<keyof DriverRegistrationPayload> = [
    'fullName',
    'phone',
    'altPhone',
    'city',
    'address',
    'driverPhotoDataUrl',
    'vehicleType',
    'vehicleNumber',
    'vehicleMakeModel',
    'vehicleYear',
    'vehicleCapacityKg',
    'vehicleDimensions',
    'vehicleFuelType',
    'vehiclePhotoDataUrl',
    'rcNumber',
    'rcOwnerName',
    'rcExpiryDate',
    'insurancePolicyNumber',
    'insuranceExpiryDate',
    'rcPhotoDataUrl',
    'dlNumber',
    'dlClass',
    'dlIssueState',
    'dlExpiryDate',
    'dlFrontPhotoDataUrl',
    'dlBackPhotoDataUrl',
  ];
  for (const key of allowedKeys) {
    if (patch[key] !== undefined) {
      updates[key] = patch[key];
    }
  }

  const updated = await db
    .update(driverProfiles)
    .set(updates)
    .where(eq(driverProfiles.uid, uid))
    .returning();
  return updated[0] ? mapDriverRow(updated[0]) : null;
}

export async function updateDriverDutyStatus(
  uid: string,
  isOnline: boolean
): Promise<DriverProfile | null> {
  const updated = await db
    .update(driverProfiles)
    .set({isOnline, updatedAt: new Date()})
    .where(eq(driverProfiles.uid, uid))
    .returning();
  return updated[0] ? mapDriverRow(updated[0]) : null;
}

export async function updateDriverGpsLocation(
  uid: string,
  loc: {
    lat: number;
    lng: number;
    heading: number | null;
    speedKmh: number | null;
  }
) {
  const now = new Date();
  const updated = await db
    .update(driverProfiles)
    .set({
      currentLat: loc.lat,
      currentLng: loc.lng,
      currentHeading: loc.heading,
      currentSpeedKmh: loc.speedKmh,
      locationUpdatedAt: now,
      updatedAt: now,
    })
    .where(eq(driverProfiles.uid, uid))
    .returning({
      lat: driverProfiles.currentLat,
      lng: driverProfiles.currentLng,
      heading: driverProfiles.currentHeading,
      speedKmh: driverProfiles.currentSpeedKmh,
      updatedAt: driverProfiles.locationUpdatedAt,
    });
  const row = updated[0];
  if (!row || row.lat == null || row.lng == null) return null;
  return {
    lat: row.lat,
    lng: row.lng,
    heading: row.heading,
    speedKmh: row.speedKmh,
    updatedAt: row.updatedAt?.toISOString() ?? now.toISOString(),
  };
}
