import {and, desc, eq, sql} from 'drizzle-orm';
import {
  generateSecureReferralCode,
  generateSecureTokenHex,
  isValidStatusTransition,
  sanitizePublicPlacePoint,
} from '../lib/security.ts';
import {db} from './index.ts';
import {
  claims,
  coinTransactions,
  emergencyContacts,
  notifications,
  supportTickets,
  trips,
  users,
  walletTransactions,
} from './schema.ts';
import type {TripStatus} from '../types.ts';

function dbError(label: string, error: unknown): never {
  console.error(`${label}:`, error);
  throw new Error('Database operation failed. Please try again later.', {
    cause: error,
  });
}

function generateReferralCode(name: string): string {
  return generateSecureReferralCode(name);
}

export async function getOrCreateUser(params: {
  uid: string;
  email: string;
  name: string;
}) {
  try {
    const safeName = params.name.trim() || params.email.split('@')[0] || 'Rider';
    const safeEmail = params.email.trim().toLowerCase();
    const initialCode = generateReferralCode(safeName);

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, params.uid))
      .limit(1);

    const isNewUser = existing.length === 0;

    const upserted = await db
      .insert(users)
      .values({
        uid: params.uid,
        name: safeName,
        email: safeEmail,
        phone: '',
        referralCode: initialCode,
        preferencesJson: JSON.stringify({
          smsAlerts: true,
          emailReceipts: true,
          promoOffers: true,
          liveShareByDefault: true,
          defaultPayment: 'upi',
        }),
        passStateJson: JSON.stringify({
          activePlanId: null,
          activatedAt: null,
          expiresAt: null,
          tripsRemaining: 0,
          totalSaved: 0,
        }),
        appliedCouponCode: 'FIRSTHAUL',
        autoRedeemCoins: false,
        referralCount: 0,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: safeEmail,
          updatedAt: new Date(),
        },
      })
      .returning();

    const userRow = upserted[0];

    if (isNewUser && userRow) {
      const nowId = Date.now();
      await db
        .insert(walletTransactions)
        .values({
          id: `wt-welcome-${userRow.id}`,
          userId: userRow.id,
          title: 'Welcome wallet bonus',
          amount: 100,
          method: 'PortLug Credit',
        })
        .onConflictDoNothing();

      await db
        .insert(coinTransactions)
        .values({
          id: `ct-welcome-${userRow.id}`,
          userId: userRow.id,
          label: 'Welcome registration bonus',
          coins: 100,
        })
        .onConflictDoNothing();

      await db
        .insert(notifications)
        .values([
          {
            id: `nt-welcome-1-${userRow.id}`,
            userId: userRow.id,
            title: `Welcome aboard, ${safeName.split(' ')[0] || 'Rider'}`,
            message:
              '100 PortLug Coins and ₹100 wallet credit have been added to your account.',
            category: 'account',
            read: false,
          },
          {
            id: `nt-welcome-2-${userRow.id}`,
            userId: userRow.id,
            title: '3 coupons ready in My Rewards',
            message: 'Use code FIRSTHAUL for ₹50 off your first parcel dispatch.',
            category: 'reward',
            read: true,
          },
        ])
        .onConflictDoNothing();

      void nowId;
    }

    return userRow;
  } catch (error) {
    dbError('Failed to upsert user', error);
  }
}

export async function getUserByUid(uid: string) {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    dbError('Failed to fetch user', error);
  }
}

export async function loadBootstrapData(params: {
  uid: string;
  email: string;
  name: string;
}) {
  const userRow = await getOrCreateUser(params);
  if (!userRow) throw new Error('User record unavailable.');

  try {
    const [
      tripRows,
      walletRows,
      coinRows,
      notifRows,
      claimRows,
      contactRows,
      ticketRows,
    ] = await Promise.all([
      db
        .select()
        .from(trips)
        .where(eq(trips.userId, userRow.id))
        .orderBy(desc(trips.createdAt))
        .limit(100),
      db
        .select()
        .from(walletTransactions)
        .where(eq(walletTransactions.userId, userRow.id))
        .orderBy(desc(walletTransactions.createdAt))
        .limit(100),
      db
        .select()
        .from(coinTransactions)
        .where(eq(coinTransactions.userId, userRow.id))
        .orderBy(desc(coinTransactions.createdAt))
        .limit(100),
      db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, userRow.id))
        .orderBy(desc(notifications.createdAt))
        .limit(100),
      db
        .select()
        .from(claims)
        .where(eq(claims.userId, userRow.id))
        .orderBy(desc(claims.createdAt))
        .limit(100),
      db
        .select()
        .from(emergencyContacts)
        .where(eq(emergencyContacts.userId, userRow.id))
        .orderBy(desc(emergencyContacts.createdAt))
        .limit(50),
      db
        .select()
        .from(supportTickets)
        .where(eq(supportTickets.userId, userRow.id))
        .orderBy(desc(supportTickets.createdAt))
        .limit(50),
    ]);

    return {
      user: {
        name: userRow.name,
        email: userRow.email,
        phone: userRow.phone,
        referralCode: userRow.referralCode,
        joinedAt: userRow.joinedAt.toISOString(),
      },
      preferences: safeJsonParse(userRow.preferencesJson, {
        smsAlerts: true,
        emailReceipts: true,
        promoOffers: true,
        liveShareByDefault: true,
        defaultPayment: 'upi',
      }),
      passState: safeJsonParse(userRow.passStateJson, {
        activePlanId: null,
        activatedAt: null,
        expiresAt: null,
        tripsRemaining: 0,
        totalSaved: 0,
      }),
      appliedCouponCode: userRow.appliedCouponCode,
      autoRedeemCoins: userRow.autoRedeemCoins,
      referralCount: userRow.referralCount,
      trips: tripRows.map((row) => {
        const parsed = safeJsonParse<Record<string, unknown>>(row.payloadJson, {});
        const liveLocation =
          typeof row.driverLat === 'number' &&
          typeof row.driverLng === 'number' &&
          row.locationUpdatedAt
            ? {
                lat: row.driverLat,
                lng: row.driverLng,
                heading: row.driverHeading,
                speedKmh: row.driverSpeedKmh,
                updatedAt: row.locationUpdatedAt.toISOString(),
              }
            : null;
        return {
          ...parsed,
          id: row.id,
          status: row.status,
          vehicleId: row.vehicleId,
          loadConfirmed: row.loadConfirmed,
          loadConfirmedAt: row.loadConfirmedAt
            ? row.loadConfirmedAt.toISOString()
            : null,
          trackingShareToken: row.trackingShareToken ?? null,
          driverShareToken: row.driverShareToken ?? null,
          liveLocation,
        };
      }),
      walletTransactions: walletRows.map((r) => ({
        id: r.id,
        title: r.title,
        amount: r.amount,
        method: r.method,
        createdAt: r.createdAt.toISOString(),
      })),
      coinHistory: coinRows.map((r) => ({
        id: r.id,
        label: r.label,
        coins: r.coins,
        createdAt: r.createdAt.toISOString(),
      })),
      notifications: notifRows.map((r) => ({
        id: r.id,
        title: r.title,
        message: r.message,
        category: r.category,
        read: r.read,
        createdAt: r.createdAt.toISOString(),
      })),
      claims: claimRows.map((r) => ({
        id: r.id,
        tripId: r.tripId,
        issueType: r.issueType,
        amountClaimed: r.amountClaimed,
        description: r.description,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      })),
      contacts: contactRows.map((r) => ({
        id: r.id,
        name: r.name,
        phone: r.phone,
        relation: r.relation,
      })),
      tickets: ticketRows.map((r) => ({
        id: r.id,
        subject: r.subject,
        message: r.message,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    dbError('Failed to load bootstrap data', error);
  }
}

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function updateUserSettings(
  uid: string,
  updates: {
    name?: string;
    phone?: string;
    email?: string;
    preferencesJson?: string;
    passStateJson?: string;
    appliedCouponCode?: string | null;
    autoRedeemCoins?: boolean;
    referralCount?: number;
  }
) {
  try {
    const patch: Record<string, unknown> = {updatedAt: new Date()};
    if (updates.name !== undefined) patch.name = updates.name;
    if (updates.phone !== undefined) patch.phone = updates.phone;
    if (updates.email !== undefined) patch.email = updates.email;
    if (updates.preferencesJson !== undefined) {
      patch.preferencesJson = updates.preferencesJson;
    }
    if (updates.passStateJson !== undefined) {
      patch.passStateJson = updates.passStateJson;
    }
    if (updates.appliedCouponCode !== undefined) {
      patch.appliedCouponCode = updates.appliedCouponCode;
    }
    if (updates.autoRedeemCoins !== undefined) {
      patch.autoRedeemCoins = updates.autoRedeemCoins;
    }
    if (updates.referralCount !== undefined) {
      patch.referralCount = updates.referralCount;
    }
    const rows = await db
      .update(users)
      .set(patch)
      .where(eq(users.uid, uid))
      .returning();
    return rows[0] ?? null;
  } catch (error) {
    dbError('Failed to update user settings', error);
  }
}

export async function saveTripForUser(
  uid: string,
  trip: {
    id: string;
    status: string;
    vehicleId: string;
    loadConfirmed: 'pending' | 'yes' | 'no';
    loadConfirmedAt?: string | null;
    distanceKm: number;
    durationMin: number;
    totalFare: number;
    paymentMethod: string;
    payload: Record<string, unknown>;
  }
): Promise<{
  conflict: boolean;
  trackingShareToken: string | null;
  driverShareToken: string | null;
}> {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  try {
    const existing = await db
      .select({
        userId: trips.userId,
        trackingShareToken: trips.trackingShareToken,
        driverShareToken: trips.driverShareToken,
      })
      .from(trips)
      .where(eq(trips.id, trip.id))
      .limit(1);

    if (existing[0] && existing[0].userId !== userRow.id) {
      return {
        conflict: true,
        trackingShareToken: null,
        driverShareToken: null,
      };
    }

    const shareToken =
      existing[0]?.trackingShareToken ?? generateSecureTokenHex(16);
    const driverToken =
      existing[0]?.driverShareToken ?? generateSecureTokenHex(16);

    if (existing[0]) {
      await db
        .update(trips)
        .set({
          status: trip.status,
          loadConfirmed: trip.loadConfirmed,
          loadConfirmedAt: trip.loadConfirmedAt
            ? new Date(trip.loadConfirmedAt)
            : null,
          payloadJson: JSON.stringify(trip.payload),
          trackingShareToken: shareToken,
          driverShareToken: driverToken,
          updatedAt: new Date(),
        })
        .where(and(eq(trips.id, trip.id), eq(trips.userId, userRow.id)));
      return {
        conflict: false,
        trackingShareToken: shareToken,
        driverShareToken: driverToken,
      };
    }

    await db.insert(trips).values({
      id: trip.id,
      userId: userRow.id,
      status: trip.status,
      vehicleId: trip.vehicleId,
      loadConfirmed: trip.loadConfirmed,
      loadConfirmedAt: trip.loadConfirmedAt
        ? new Date(trip.loadConfirmedAt)
        : null,
      distanceKm: trip.distanceKm,
      durationMin: trip.durationMin,
      totalFare: Math.round(trip.totalFare),
      paymentMethod: trip.paymentMethod,
      payloadJson: JSON.stringify(trip.payload),
      trackingShareToken: shareToken,
      driverShareToken: driverToken,
    });
    return {
      conflict: false,
      trackingShareToken: shareToken,
      driverShareToken: driverToken,
    };
  } catch (error) {
    dbError('Failed to save trip', error);
  }
}

export async function ensureTripShareToken(uid: string, tripId: string) {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  try {
    const existing = await db
      .select({token: trips.trackingShareToken})
      .from(trips)
      .where(and(eq(trips.id, tripId), eq(trips.userId, userRow.id)))
      .limit(1);
    if (!existing[0]) return null;
    if (existing[0].token) return existing[0].token;
    const token = generateSecureTokenHex(16);
    await db
      .update(trips)
      .set({trackingShareToken: token, updatedAt: new Date()})
      .where(and(eq(trips.id, tripId), eq(trips.userId, userRow.id)));
    return token;
  } catch (error) {
    dbError('Failed to generate share token', error);
  }
}

export async function rotateTripShareToken(uid: string, tripId: string) {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  try {
    const token = generateSecureTokenHex(16);
    const updated = await db
      .update(trips)
      .set({trackingShareToken: token, updatedAt: new Date()})
      .where(and(eq(trips.id, tripId), eq(trips.userId, userRow.id)))
      .returning({token: trips.trackingShareToken});
    return updated[0]?.token ?? null;
  } catch (error) {
    dbError('Failed to rotate share token', error);
  }
}

export async function ensureDriverShareToken(uid: string, tripId: string) {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  try {
    const existing = await db
      .select({token: trips.driverShareToken})
      .from(trips)
      .where(and(eq(trips.id, tripId), eq(trips.userId, userRow.id)))
      .limit(1);
    if (!existing[0]) return null;
    if (existing[0].token) return existing[0].token;
    const token = generateSecureTokenHex(16);
    await db
      .update(trips)
      .set({driverShareToken: token, updatedAt: new Date()})
      .where(and(eq(trips.id, tripId), eq(trips.userId, userRow.id)));
    return token;
  } catch (error) {
    dbError('Failed to generate driver link token', error);
  }
}

export async function rotateDriverShareToken(uid: string, tripId: string) {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  try {
    const token = generateSecureTokenHex(16);
    const updated = await db
      .update(trips)
      .set({driverShareToken: token, updatedAt: new Date()})
      .where(and(eq(trips.id, tripId), eq(trips.userId, userRow.id)))
      .returning({token: trips.driverShareToken});
    return updated[0]?.token ?? null;
  } catch (error) {
    dbError('Failed to rotate driver link token', error);
  }
}

export async function updateTripLocationForUser(
  uid: string,
  tripId: string,
  location: {
    lat: number;
    lng: number;
    heading?: number | null;
    speedKmh?: number | null;
  }
) {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  try {
    const now = new Date();
    const updated = await db
      .update(trips)
      .set({
        driverLat: location.lat,
        driverLng: location.lng,
        driverHeading:
          typeof location.heading === 'number' && Number.isFinite(location.heading)
            ? location.heading
            : null,
        driverSpeedKmh:
          typeof location.speedKmh === 'number' && Number.isFinite(location.speedKmh)
            ? Math.max(0, location.speedKmh)
            : null,
        locationUpdatedAt: now,
        updatedAt: now,
      })
      .where(and(eq(trips.id, tripId), eq(trips.userId, userRow.id)))
      .returning({
        lat: trips.driverLat,
        lng: trips.driverLng,
        heading: trips.driverHeading,
        speedKmh: trips.driverSpeedKmh,
        updatedAt: trips.locationUpdatedAt,
      });
    if (!updated[0] || updated[0].lat == null || updated[0].lng == null) {
      return null;
    }
    return {
      lat: updated[0].lat,
      lng: updated[0].lng,
      heading: updated[0].heading,
      speedKmh: updated[0].speedKmh,
      updatedAt: updated[0].updatedAt?.toISOString() ?? now.toISOString(),
    };
  } catch (error) {
    dbError('Failed to update vehicle location', error);
  }
}

export async function getTripLocationForUser(uid: string, tripId: string) {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  try {
    const rows = await db
      .select({
        status: trips.status,
        loadConfirmed: trips.loadConfirmed,
        loadConfirmedAt: trips.loadConfirmedAt,
        lat: trips.driverLat,
        lng: trips.driverLng,
        heading: trips.driverHeading,
        speedKmh: trips.driverSpeedKmh,
        updatedAt: trips.locationUpdatedAt,
        trackingShareToken: trips.trackingShareToken,
        driverShareToken: trips.driverShareToken,
      })
      .from(trips)
      .where(and(eq(trips.id, tripId), eq(trips.userId, userRow.id)))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    return {
      status: row.status,
      loadConfirmed: row.loadConfirmed,
      loadConfirmedAt: row.loadConfirmedAt
        ? row.loadConfirmedAt.toISOString()
        : null,
      trackingShareToken: row.trackingShareToken ?? null,
      driverShareToken: row.driverShareToken ?? null,
      liveLocation:
        typeof row.lat === 'number' &&
        typeof row.lng === 'number' &&
        row.updatedAt
          ? {
              lat: row.lat,
              lng: row.lng,
              heading: row.heading,
              speedKmh: row.speedKmh,
              updatedAt: row.updatedAt.toISOString(),
            }
          : null,
    };
  } catch (error) {
    dbError('Failed to fetch vehicle location', error);
  }
}

export async function getSharedTripByToken(token: string) {
  try {
    const rows = await db
      .select()
      .from(trips)
      .where(eq(trips.trackingShareToken, token))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    const parsed = safeJsonParse<{
      pickup?: unknown;
      stop?: unknown;
      drop?: unknown;
      driver?: {name?: string; vehicleNumber?: string; rating?: number};
    }>(row.payloadJson, {});

    const hideLiveGps = row.status === 'cancelled';

    return {
      id: row.id,
      status: row.status,
      vehicleId: row.vehicleId,
      loadConfirmed: row.loadConfirmed,
      loadConfirmedAt: row.loadConfirmedAt
        ? row.loadConfirmedAt.toISOString()
        : null,
      distanceKm: row.distanceKm,
      durationMin: row.durationMin,
      pickup: sanitizePublicPlacePoint(parsed.pickup),
      stop: sanitizePublicPlacePoint(parsed.stop),
      drop: sanitizePublicPlacePoint(parsed.drop),
      driver: {
        name:
          typeof parsed.driver?.name === 'string'
            ? parsed.driver.name.slice(0, 80)
            : 'Assigned partner',
        vehicleNumber:
          typeof parsed.driver?.vehicleNumber === 'string'
            ? parsed.driver.vehicleNumber.slice(0, 32)
            : '',
        rating:
          typeof parsed.driver?.rating === 'number' &&
          Number.isFinite(parsed.driver.rating)
            ? Math.min(5, Math.max(1, parsed.driver.rating))
            : 4.8,
      },
      liveLocation:
        !hideLiveGps &&
        typeof row.driverLat === 'number' &&
        typeof row.driverLng === 'number' &&
        row.locationUpdatedAt
          ? {
              lat: row.driverLat,
              lng: row.driverLng,
              heading: row.driverHeading,
              speedKmh: row.driverSpeedKmh,
              updatedAt: row.locationUpdatedAt.toISOString(),
            }
          : null,
    };
  } catch (error) {
    dbError('Failed to load shared tracking view', error);
  }
}

export async function getDriverJobByToken(token: string) {
  try {
    const rows = await db
      .select({
        trip: trips,
        clientName: users.name,
        clientPhone: users.phone,
        clientEmail: users.email,
      })
      .from(trips)
      .innerJoin(users, eq(trips.userId, users.id))
      .where(eq(trips.driverShareToken, token))
      .limit(1);

    const record = rows[0];
    if (!record) return null;
    const row = record.trip;
    const parsed = safeJsonParse<{
      pickup?: unknown;
      stop?: unknown;
      drop?: unknown;
      luggageCategory?: string;
      helperCount?: number;
      goodsProtected?: boolean;
      receiverName?: string;
      receiverPhone?: string;
      notes?: string;
      scheduledFor?: string | null;
      driver?: {name?: string; vehicleNumber?: string; rating?: number};
    }>(row.payloadJson, {});

    const isClosed = row.status === 'completed' || row.status === 'cancelled';

    return {
      id: row.id,
      status: row.status,
      vehicleId: row.vehicleId,
      loadConfirmed: row.loadConfirmed,
      loadConfirmedAt: row.loadConfirmedAt
        ? row.loadConfirmedAt.toISOString()
        : null,
      distanceKm: row.distanceKm,
      durationMin: row.durationMin,
      paymentMethod: row.paymentMethod,
      fareTotal: row.totalFare,
      scheduledFor:
        typeof parsed.scheduledFor === 'string' ? parsed.scheduledFor : null,
      luggageCategory:
        typeof parsed.luggageCategory === 'string'
          ? parsed.luggageCategory.slice(0, 32)
          : 'suitcases',
      helperCount:
        typeof parsed.helperCount === 'number' && Number.isFinite(parsed.helperCount)
          ? Math.min(2, Math.max(0, Math.floor(parsed.helperCount)))
          : 0,
      goodsProtected: Boolean(parsed.goodsProtected),
      pickup: sanitizePublicPlacePoint(parsed.pickup),
      stop: sanitizePublicPlacePoint(parsed.stop),
      drop: sanitizePublicPlacePoint(parsed.drop),
      // Redact client contact details automatically after delivery or cancellation
      clientRedacted: isClosed,
      client: isClosed
        ? {name: '', phone: '', email: ''}
        : {
            name: record.clientName.slice(0, 80),
            phone: record.clientPhone.slice(0, 32),
            email: record.clientEmail.slice(0, 254),
          },
      receiverName: isClosed
        ? ''
        : typeof parsed.receiverName === 'string'
        ? parsed.receiverName.slice(0, 80)
        : '',
      receiverPhone: isClosed
        ? ''
        : typeof parsed.receiverPhone === 'string'
        ? parsed.receiverPhone.slice(0, 32)
        : '',
      notes: isClosed
        ? ''
        : typeof parsed.notes === 'string'
        ? parsed.notes.slice(0, 400)
        : '',
      driver: {
        name:
          typeof parsed.driver?.name === 'string'
            ? parsed.driver.name.slice(0, 80)
            : 'Assigned partner',
        vehicleNumber:
          typeof parsed.driver?.vehicleNumber === 'string'
            ? parsed.driver.vehicleNumber.slice(0, 32)
            : '',
      },
      liveLocation:
        !isClosed &&
        typeof row.driverLat === 'number' &&
        typeof row.driverLng === 'number' &&
        row.locationUpdatedAt
          ? {
              lat: row.driverLat,
              lng: row.driverLng,
              heading: row.driverHeading,
              speedKmh: row.driverSpeedKmh,
              updatedAt: row.locationUpdatedAt.toISOString(),
            }
          : null,
    };
  } catch (error) {
    dbError('Failed to load driver job view', error);
  }
}

export async function updateDriverJobLocation(
  token: string,
  location: {
    lat: number;
    lng: number;
    heading?: number | null;
    speedKmh?: number | null;
  }
) {
  try {
    const existing = await db
      .select({id: trips.id, status: trips.status})
      .from(trips)
      .where(eq(trips.driverShareToken, token))
      .limit(1);
    const trip = existing[0];
    if (!trip) return {notFound: true as const};
    if (trip.status === 'completed' || trip.status === 'cancelled') {
      return {closed: true as const};
    }
    const now = new Date();
    const updated = await db
      .update(trips)
      .set({
        driverLat: location.lat,
        driverLng: location.lng,
        driverHeading:
          typeof location.heading === 'number' && Number.isFinite(location.heading)
            ? location.heading
            : null,
        driverSpeedKmh:
          typeof location.speedKmh === 'number' && Number.isFinite(location.speedKmh)
            ? Math.max(0, location.speedKmh)
            : null,
        locationUpdatedAt: now,
        updatedAt: now,
      })
      .where(eq(trips.id, trip.id))
      .returning({
        lat: trips.driverLat,
        lng: trips.driverLng,
        heading: trips.driverHeading,
        speedKmh: trips.driverSpeedKmh,
        updatedAt: trips.locationUpdatedAt,
      });
    const row = updated[0];
    if (!row || row.lat == null || row.lng == null) {
      return {notFound: true as const};
    }
    return {
      liveLocation: {
        lat: row.lat,
        lng: row.lng,
        heading: row.heading,
        speedKmh: row.speedKmh,
        updatedAt: row.updatedAt?.toISOString() ?? now.toISOString(),
      },
    };
  } catch (error) {
    dbError('Failed to update driver GPS location', error);
  }
}

export async function updateDriverJobStatus(token: string, nextStatus: TripStatus) {
  try {
    const existing = await db
      .select({id: trips.id, status: trips.status, payloadJson: trips.payloadJson})
      .from(trips)
      .where(eq(trips.driverShareToken, token))
      .limit(1);
    const trip = existing[0];
    if (!trip) return {notFound: true as const};
    if (trip.status === 'completed' || trip.status === 'cancelled') {
      return {closed: true as const};
    }
    if (nextStatus === 'cancelled') {
      return {invalidTransition: true as const};
    }
    if (!isValidStatusTransition(trip.status, nextStatus)) {
      return {invalidTransition: true as const};
    }
    const existingPayload = safeJsonParse<Record<string, unknown>>(
      trip.payloadJson,
      {}
    );
    const updated = await db
      .update(trips)
      .set({
        status: nextStatus,
        payloadJson: JSON.stringify({...existingPayload, status: nextStatus}),
        updatedAt: new Date(),
      })
      .where(eq(trips.id, trip.id))
      .returning({status: trips.status});
    return {status: updated[0]?.status ?? nextStatus};
  } catch (error) {
    dbError('Failed to update driver job status', error);
  }
}

export async function updateTripStatusOrFill(
  uid: string,
  tripId: string,
  updates: {
    status?: string;
    loadConfirmed?: 'pending' | 'yes' | 'no';
    payload?: Record<string, unknown>;
  }
) {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  try {
    const existing = await db
      .select()
      .from(trips)
      .where(and(eq(trips.id, tripId), eq(trips.userId, userRow.id)))
      .limit(1);
    if (!existing[0]) return null;

    if (
      updates.status &&
      !isValidStatusTransition(existing[0].status, updates.status as TripStatus)
    ) {
      return {invalidTransition: true as const};
    }

    const patch: Record<string, unknown> = {updatedAt: new Date()};
    if (updates.status) patch.status = updates.status;
    if (updates.loadConfirmed) {
      patch.loadConfirmed = updates.loadConfirmed;
      patch.loadConfirmedAt =
        updates.loadConfirmed === 'pending' ? null : new Date();
    }
    if (updates.payload) {
      const existingPayload = safeJsonParse<Record<string, unknown>>(
        existing[0].payloadJson,
        {}
      );
      patch.payloadJson = JSON.stringify({
        ...existingPayload,
        status: updates.status ?? existing[0].status,
        loadConfirmed: updates.loadConfirmed ?? existing[0].loadConfirmed,
        loadConfirmedAt:
          updates.loadConfirmed === 'pending'
            ? null
            : patch.loadConfirmedAt instanceof Date
            ? patch.loadConfirmedAt.toISOString()
            : existingPayload.loadConfirmedAt ?? null,
      });
    }

    const updated = await db
      .update(trips)
      .set(patch)
      .where(and(eq(trips.id, tripId), eq(trips.userId, userRow.id)))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    dbError('Failed to update trip', error);
  }
}

export async function deleteTripForUser(uid: string, tripId: string) {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  try {
    await db
      .delete(trips)
      .where(and(eq(trips.id, tripId), eq(trips.userId, userRow.id)));
  } catch (error) {
    dbError('Failed to delete trip', error);
  }
}

export async function addWalletTxForUser(
  uid: string,
  tx: {id: string; title: string; amount: number; method: string}
): Promise<{ok: boolean; insufficientBalance?: boolean}> {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  const roundedAmount = Math.round(tx.amount);
  try {
    return await db.transaction(async (trx) => {
      if (roundedAmount < 0) {
        const balanceRows = await trx
          .select({
            total: sql<number>`COALESCE(SUM(${walletTransactions.amount}), 0)::int`,
          })
          .from(walletTransactions)
          .where(eq(walletTransactions.userId, userRow.id));
        const currentBalance = Number(balanceRows[0]?.total ?? 0);
        if (currentBalance + roundedAmount < 0) {
          return {ok: false, insufficientBalance: true};
        }
      }
      await trx
        .insert(walletTransactions)
        .values({
          id: tx.id,
          userId: userRow.id,
          title: tx.title,
          amount: roundedAmount,
          method: tx.method,
        })
        .onConflictDoNothing();
      return {ok: true};
    });
  } catch (error) {
    dbError('Failed to save wallet transaction', error);
  }
}

export async function addCoinTxForUser(
  uid: string,
  tx: {id: string; label: string; coins: number}
): Promise<{ok: boolean; insufficientCoins?: boolean}> {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  const roundedCoins = Math.round(tx.coins);
  try {
    return await db.transaction(async (trx) => {
      if (roundedCoins < 0) {
        const balanceRows = await trx
          .select({
            total: sql<number>`COALESCE(SUM(${coinTransactions.coins}), 0)::int`,
          })
          .from(coinTransactions)
          .where(eq(coinTransactions.userId, userRow.id));
        const currentCoins = Number(balanceRows[0]?.total ?? 0);
        if (currentCoins + roundedCoins < 0) {
          return {ok: false, insufficientCoins: true};
        }
      }
      await trx
        .insert(coinTransactions)
        .values({
          id: tx.id,
          userId: userRow.id,
          label: tx.label,
          coins: roundedCoins,
        })
        .onConflictDoNothing();
      return {ok: true};
    });
  } catch (error) {
    dbError('Failed to save coin transaction', error);
  }
}

export async function addNotificationForUser(
  uid: string,
  n: {
    id: string;
    title: string;
    message: string;
    category: string;
    read: boolean;
  }
) {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  try {
    await db
      .insert(notifications)
      .values({
        id: n.id,
        userId: userRow.id,
        title: n.title,
        message: n.message,
        category: n.category,
        read: n.read,
      })
      .onConflictDoNothing();
  } catch (error) {
    dbError('Failed to save notification', error);
  }
}

export async function markNotificationReadForUser(
  uid: string,
  notifId?: string
) {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  try {
    if (notifId) {
      await db
        .update(notifications)
        .set({read: true})
        .where(
          and(eq(notifications.id, notifId), eq(notifications.userId, userRow.id))
        );
    } else {
      await db
        .update(notifications)
        .set({read: true})
        .where(eq(notifications.userId, userRow.id));
    }
  } catch (error) {
    dbError('Failed to update notifications', error);
  }
}

export async function clearNotificationsForUser(uid: string) {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  try {
    await db.delete(notifications).where(eq(notifications.userId, userRow.id));
  } catch (error) {
    dbError('Failed to clear notifications', error);
  }
}

export async function addClaimForUser(
  uid: string,
  claim: {
    id: string;
    tripId: string;
    issueType: string;
    amountClaimed: number;
    description: string;
    status: string;
  }
): Promise<{ok: boolean; tripNotFound?: boolean}> {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  try {
    const ownedTrip = await db
      .select({id: trips.id})
      .from(trips)
      .where(and(eq(trips.id, claim.tripId), eq(trips.userId, userRow.id)))
      .limit(1);
    if (!ownedTrip[0]) {
      return {ok: false, tripNotFound: true};
    }

    await db.insert(claims).values({
      id: claim.id,
      userId: userRow.id,
      tripId: claim.tripId,
      issueType: claim.issueType,
      amountClaimed: Math.min(10000, Math.max(0, Math.round(claim.amountClaimed))),
      description: claim.description,
      status: claim.status,
    });
    return {ok: true};
  } catch (error) {
    dbError('Failed to save claim', error);
  }
}

export async function addContactForUser(
  uid: string,
  c: {id: string; name: string; phone: string; relation: string}
) {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  try {
    await db.insert(emergencyContacts).values({
      id: c.id,
      userId: userRow.id,
      name: c.name,
      phone: c.phone,
      relation: c.relation,
    });
  } catch (error) {
    dbError('Failed to save emergency contact', error);
  }
}

export async function deleteContactForUser(uid: string, contactId: string) {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  try {
    await db
      .delete(emergencyContacts)
      .where(
        and(
          eq(emergencyContacts.id, contactId),
          eq(emergencyContacts.userId, userRow.id)
        )
      );
  } catch (error) {
    dbError('Failed to delete contact', error);
  }
}

export async function addTicketForUser(
  uid: string,
  t: {id: string; subject: string; message: string; status: string}
) {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  try {
    await db.insert(supportTickets).values({
      id: t.id,
      userId: userRow.id,
      subject: t.subject,
      message: t.message,
      status: t.status,
    });
  } catch (error) {
    dbError('Failed to save support ticket', error);
  }
}

export async function resetUserHistory(uid: string) {
  const userRow = await getUserByUid(uid);
  if (!userRow) throw new Error('User not found.');
  try {
    await Promise.all([
      db.delete(trips).where(eq(trips.userId, userRow.id)),
      db.delete(claims).where(eq(claims.userId, userRow.id)),
      db.delete(supportTickets).where(eq(supportTickets.userId, userRow.id)),
    ]);
  } catch (error) {
    dbError('Failed to reset user history', error);
  }
}
