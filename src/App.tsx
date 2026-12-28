import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {APIProvider} from '@vis.gl/react-google-maps';
import {onAuthStateChanged, type User} from 'firebase/auth';
import {Loader2} from 'lucide-react';
import {ActiveTripPanel} from './components/ActiveTripPanel';
import {BookingPanel} from './components/BookingPanel';
import {DriverJobView} from './components/DriverJobView';
import {FleetView} from './components/FleetView';
import {LiveMapCanvas} from './components/LiveMapCanvas';
import {ProfileView} from './components/profile/ProfileView';
import {RegistrationScreen} from './components/RegistrationScreen';
import {SharedTrackerView} from './components/SharedTrackerView';
import {TripsView} from './components/TripsView';
import {
  DEFAULT_PREFERENCES,
  INITIAL_PASS_STATE,
  POWERPASS_PLANS,
  REWARD_COUPONS,
} from './data/profileDefaults';
import {
  calculateFare,
  createDriverAssignment,
  getVehicleById,
} from './data/vehicles';
import {auth, authFetch, logOutFirebase} from './lib/firebase';
import {
  AppNotification,
  AppTab,
  ClaimRecord,
  CoinTransaction,
  EmergencyContact,
  LatLngLiteral,
  LuggageCategory,
  PaymentMethod,
  PlacePoint,
  PowerPassPlan,
  PowerPassState,
  ProfileSectionId,
  RouteSummary,
  SavedAddress,
  SupportTicket,
  TripBooking,
  TripStatus,
  UserPreferences,
  UserProfile,
  VehicleId,
  WalletTransaction,
} from './types';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';

function interpolatePath(
  path: LatLngLiteral[],
  progress: number
): LatLngLiteral | null {
  if (path.length === 0) return null;
  if (path.length === 1 || progress <= 0) return path[0];
  if (progress >= 1) return path[path.length - 1];

  const exactIndex = progress * (path.length - 1);
  const low = Math.floor(exactIndex);
  const high = Math.min(path.length - 1, low + 1);
  const frac = exactIndex - low;

  return {
    lat: path[low].lat + (path[high].lat - path[low].lat) * frac,
    lng: path[low].lng + (path[high].lng - path[low].lng) * frac,
  };
}

function isTripActive(trip: TripBooking): boolean {
  return (
    trip.status === 'matching' ||
    trip.status === 'en_route_pickup' ||
    trip.status === 'arrived_pickup' ||
    trip.status === 'in_transit'
  );
}

const NEXT_STATUS: Record<TripStatus, TripStatus> = {
  matching: 'en_route_pickup',
  en_route_pickup: 'arrived_pickup',
  arrived_pickup: 'in_transit',
  in_transit: 'completed',
  completed: 'completed',
  cancelled: 'cancelled',
};

interface BootstrapPayload {
  user: UserProfile;
  preferences: UserPreferences;
  passState: PowerPassState;
  appliedCouponCode: string | null;
  autoRedeemCoins: boolean;
  referralCount: number;
  trips: TripBooking[];
  walletTransactions: WalletTransaction[];
  coinHistory: CoinTransaction[];
  notifications: AppNotification[];
  claims: ClaimRecord[];
  contacts: EmergencyContact[];
  tickets: SupportTicket[];
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  // Firebase Auth & Bootstrap state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Client Account State (backed by Cloud SQL PostgreSQL)
  const [user, setUser] = useState<UserProfile | null>(null);
  const [walletTransactions, setWalletTransactions] = useState<
    WalletTransaction[]
  >([]);
  const [coinHistory, setCoinHistory] = useState<CoinTransaction[]>([]);
  const [passState, setPassState] =
    useState<PowerPassState>(INITIAL_PASS_STATE);
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(
    null
  );
  const [autoRedeemCoins, setAutoRedeemCoins] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [referralCount, setReferralCount] = useState<number>(0);
  const [preferences, setPreferences] =
    useState<UserPreferences>(DEFAULT_PREFERENCES);

  // Navigation State (4 Requested Sections)
  const [activeTab, setActiveTab] = useState<AppTab>('parcel');
  const [profileSection, setProfileSection] =
    useState<ProfileSectionId>('help');

  // Booking & Map State
  const [trips, setTrips] = useState<TripBooking[]>([]);
  const [savedAddresses] = useState<SavedAddress[]>([]);
  const [pickup, setPickup] = useState<PlacePoint | null>(null);
  const [stop, setStop] = useState<PlacePoint | null>(null);
  const [drop, setDrop] = useState<PlacePoint | null>(null);
  const [hasStopField, setHasStopField] = useState(false);
  const [pickingTarget, setPickingTarget] = useState<
    'pickup' | 'stop' | 'drop' | null
  >(null);
  const [isLocating, setIsLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  const [selectedVehicleId, setSelectedVehicleId] =
    useState<VehicleId>('three-wheeler');
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [focusedTripId, setFocusedTripId] = useState<string | null>(null);
  const [transitProgress, setTransitProgress] = useState(0);
  const transitTimerRef = useRef<number | null>(null);
  const [isBroadcastingGps, setIsBroadcastingGps] = useState(false);
  const [gpsBroadcastError, setGpsBroadcastError] = useState<string | null>(
    null
  );
  const gpsWatchIdRef = useRef<number | null>(null);
  const lastGpsPushAtRef = useRef<number>(0);

  const shareTrackToken = useMemo(() => {
    try {
      const token = new URLSearchParams(window.location.search).get('track');
      return token && /^[a-f0-9]{32}$/.test(token) ? token : null;
    } catch {
      return null;
    }
  }, []);

  const driverJobToken = useMemo(() => {
    try {
      const token = new URLSearchParams(window.location.search).get('driver');
      return token && /^[a-f0-9]{32}$/.test(token) ? token : null;
    } catch {
      return null;
    }
  }, []);

  const apiMutate = useCallback(async (url: string, init: RequestInit) => {
    try {
      const response = await authFetch(url, init);
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body?.error || 'Could not save changes to server.');
      }
      setSyncError(null);
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : 'Unable to sync changes right now. Please try again.'
      );
    }
  }, []);

  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setFirebaseUser(nextUser);
      setAuthError(null);

      if (!nextUser) {
        setUser(null);
        setTrips([]);
        setWalletTransactions([]);
        setCoinHistory([]);
        setNotifications([]);
        setClaims([]);
        setContacts([]);
        setTickets([]);
        setFocusedTripId(null);
        setAuthReady(true);
        setDataLoading(false);
        return;
      }

      setDataLoading(true);
      try {
        const res = await authFetch('/api/bootstrap');
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody?.error || 'Unable to load your account data.');
        }
        const data = (await res.json()) as BootstrapPayload;
        setUser(data.user);
        setPreferences(data.preferences ?? DEFAULT_PREFERENCES);
        setPassState(data.passState ?? INITIAL_PASS_STATE);
        setAppliedCouponCode(data.appliedCouponCode ?? null);
        setAutoRedeemCoins(Boolean(data.autoRedeemCoins));
        setReferralCount(Number(data.referralCount) || 0);
        setTrips(Array.isArray(data.trips) ? data.trips : []);
        setWalletTransactions(
          Array.isArray(data.walletTransactions) ? data.walletTransactions : []
        );
        setCoinHistory(
          Array.isArray(data.coinHistory) ? data.coinHistory : []
        );
        setNotifications(
          Array.isArray(data.notifications) ? data.notifications : []
        );
        setClaims(Array.isArray(data.claims) ? data.claims : []);
        setContacts(Array.isArray(data.contacts) ? data.contacts : []);
        setTickets(Array.isArray(data.tickets) ? data.tickets : []);
        const activeTrip = (data.trips ?? []).find(isTripActive);
        setFocusedTripId(activeTrip?.id ?? null);
      } catch (err) {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Unable to load your PortLug account.'
        );
        setUser(null);
      } finally {
        setAuthReady(true);
        setDataLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const pushNotification = useCallback(
    (
      title: string,
      message: string,
      category: AppNotification['category']
    ) => {
      const item: AppNotification = {
        id: `nt-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        title,
        message,
        createdAt: new Date().toISOString(),
        read: false,
        category,
      };
      setNotifications((prev) => [item, ...prev]);
      void apiMutate('/api/notifications', {
        method: 'POST',
        body: JSON.stringify(item),
      });
    },
    [apiMutate]
  );

  // Derived economic totals
  const walletBalance = useMemo(
    () => Math.max(0, walletTransactions.reduce((sum, tx) => sum + tx.amount, 0)),
    [walletTransactions]
  );
  const coinBalance = useMemo(
    () => Math.max(0, coinHistory.reduce((sum, tx) => sum + tx.coins, 0)),
    [coinHistory]
  );
  const activePassPlan = useMemo(
    () =>
      passState.activePlanId && passState.tripsRemaining > 0
        ? POWERPASS_PLANS.find((p) => p.id === passState.activePlanId) ?? null
        : null,
    [passState]
  );
  const appliedCoupon = useMemo(
    () => REWARD_COUPONS.find((c) => c.code === appliedCouponCode) ?? null,
    [appliedCouponCode]
  );

  const focusedTrip = useMemo(
    () => trips.find((t) => t.id === focusedTripId) ?? null,
    [trips, focusedTripId]
  );
  const anyActiveTrip = useMemo(
    () => trips.find(isTripActive) ?? null,
    [trips]
  );

  const mapPickup = focusedTrip ? focusedTrip.pickup : pickup;
  const mapStop = focusedTrip ? focusedTrip.stop : stop;
  const mapDrop = focusedTrip ? focusedTrip.drop : drop;

  // Live truck movement along computed Google Maps route
  useEffect(() => {
    if (transitTimerRef.current) {
      window.clearInterval(transitTimerRef.current);
      transitTimerRef.current = null;
    }
    if (!focusedTrip) {
      setTransitProgress(0);
      return;
    }
    if (focusedTrip.status === 'in_transit') {
      setTransitProgress(0.02);
      transitTimerRef.current = window.setInterval(() => {
        setTransitProgress((prev) => (prev >= 0.96 ? 0.96 : prev + 0.015));
      }, 400);
    } else if (focusedTrip.status === 'en_route_pickup') {
      setTransitProgress(0.15);
      transitTimerRef.current = window.setInterval(() => {
        setTransitProgress((prev) => (prev >= 0.95 ? 0.95 : prev + 0.03));
      }, 500);
    } else {
      setTransitProgress(0);
    }
    return () => {
      if (transitTimerRef.current) {
        window.clearInterval(transitTimerRef.current);
        transitTimerRef.current = null;
      }
    };
  }, [focusedTrip?.id, focusedTrip?.status]);

  // Poll persisted live GPS coordinates from PostgreSQL every 3s for active trips
  useEffect(() => {
    if (!firebaseUser || !focusedTripId) return;
    const active = trips.find((t) => t.id === focusedTripId);
    if (!active || !isTripActive(active)) return;

    let cancelled = false;
    const poll = async () => {
      try {
        const res = await authFetch(
          `/api/trips/${encodeURIComponent(focusedTripId)}/location`
        );
        if (!res.ok || cancelled) return;
        const json = await res.json();
        if (cancelled) return;
        setTrips((prev) =>
          prev.map((t) =>
            t.id === focusedTripId
              ? {
                  ...t,
                  status: json.status ?? t.status,
                  loadConfirmed: json.loadConfirmed ?? t.loadConfirmed,
                  loadConfirmedAt: json.loadConfirmedAt ?? t.loadConfirmedAt,
                  trackingShareToken:
                    json.trackingShareToken ?? t.trackingShareToken,
                  liveLocation: json.liveLocation ?? t.liveLocation,
                }
              : t
          )
        );
      } catch {
        // Silent transient poll failure
      }
    };

    const timer = window.setInterval(() => void poll(), 3000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [firebaseUser, focusedTripId, trips.find((t) => t.id === focusedTripId)?.status]);

  // Cleanup geolocation watch on trip switch or unmount
  useEffect(() => {
    return () => {
      if (gpsWatchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
        gpsWatchIdRef.current = null;
      }
    };
  }, [focusedTripId]);

  const driverPosition = useMemo<LatLngLiteral | null>(() => {
    if (!focusedTrip) return null;
    if (focusedTrip.liveLocation) {
      return {
        lat: focusedTrip.liveLocation.lat,
        lng: focusedTrip.liveLocation.lng,
      };
    }
    if (focusedTrip.status === 'arrived_pickup') {
      return focusedTrip.pickup.location;
    }
    if (focusedTrip.status === 'en_route_pickup') {
      const startOffset = {
        lat: focusedTrip.pickup.location.lat - 0.012,
        lng: focusedTrip.pickup.location.lng - 0.012,
      };
      return {
        lat:
          startOffset.lat +
          (focusedTrip.pickup.location.lat - startOffset.lat) * transitProgress,
        lng:
          startOffset.lng +
          (focusedTrip.pickup.location.lng - startOffset.lng) * transitProgress,
      };
    }
    if (focusedTrip.status === 'in_transit') {
      const path =
        routeSummary && routeSummary.path.length > 1
          ? routeSummary.path
          : [focusedTrip.pickup.location, focusedTrip.drop.location];
      return interpolatePath(path, transitProgress);
    }
    return null;
  }, [focusedTrip, routeSummary, transitProgress]);

  // Handlers
  const handleMapPick = useCallback(
    (coords: LatLngLiteral) => {
      if (!pickingTarget) return;
      const coordLabel = `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`;
      const point: PlacePoint = {
        label:
          pickingTarget === 'pickup'
            ? `Pickup pin (${coordLabel})`
            : pickingTarget === 'stop'
            ? `Stop pin (${coordLabel})`
            : `Drop pin (${coordLabel})`,
        address: `Map coordinates ${coordLabel}`,
        location: coords,
      };
      if (pickingTarget === 'pickup') setPickup(point);
      if (pickingTarget === 'stop') setStop(point);
      if (pickingTarget === 'drop') setDrop(point);
      setPickingTarget(null);
      setGeoNotice(null);
    },
    [pickingTarget]
  );

  const handleLocateUser = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoNotice('Geolocation is not supported in this browser.');
      return;
    }
    setIsLocating(true);
    setGeoNotice(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setPickup({
          label: 'Current location',
          address: `GPS coordinates ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`,
          location: coords,
        });
        setIsLocating(false);
      },
      () => {
        setGeoNotice(
          'Location access denied. Search an address or use Set on map.'
        );
        setIsLocating(false);
      },
      {enableHighAccuracy: true, timeout: 8000}
    );
  }, []);

  const handleConfirmBooking = useCallback(
    (payload: {
      scheduledFor: string | null;
      luggageCategory: LuggageCategory;
      helperCount: 0 | 1 | 2;
      goodsProtected: boolean;
      receiverName: string;
      receiverPhone: string;
      notes: string;
      paymentMethod: PaymentMethod;
      coinsUsed: number;
    }) => {
      if (!pickup || !drop || !routeSummary) return;
      const vehicle = getVehicleById(selectedVehicleId);
      const distanceKm = Math.max(0.5, routeSummary.distanceMeters / 1000);
      const durationMin = Math.max(1, routeSummary.durationMillis / 60000);
      const fare = calculateFare(vehicle, distanceKm, {
        hasStop: Boolean(stop),
        helperCount: payload.helperCount,
        goodsProtected: payload.goodsProtected,
        activePassPlan,
        appliedCoupon,
        coinsToRedeem: payload.coinsUsed,
      });

      const bookingId = `PL-${Math.floor(100000 + Math.random() * 900000)}`;
      const booking: TripBooking = {
        id: bookingId,
        createdAt: new Date().toISOString(),
        scheduledFor: payload.scheduledFor,
        status: 'matching',
        vehicleId: selectedVehicleId,
        pickup,
        stop,
        drop,
        distanceKm,
        durationMin,
        luggageCategory: payload.luggageCategory,
        helperCount: payload.helperCount,
        goodsProtected: payload.goodsProtected,
        receiverName: payload.receiverName,
        receiverPhone: payload.receiverPhone,
        notes: payload.notes,
        paymentMethod: payload.paymentMethod,
        appliedCouponCode:
          fare.couponDiscount > 0 && appliedCoupon ? appliedCoupon.code : null,
        coinsUsed: fare.coinsDiscount,
        fare,
        driver: createDriverAssignment(vehicle),
        loadConfirmed: 'pending',
        loadConfirmedAt: null,
      };

      setTrips((prev) => [booking, ...prev]);
      void authFetch('/api/trips', {
        method: 'POST',
        body: JSON.stringify(booking),
      })
        .then(async (res) => {
          if (!res.ok) throw new Error('Could not save booking.');
          const json = await res.json();
          setTrips((prev) =>
            prev.map((t) =>
              t.id === bookingId
                ? {
                    ...t,
                    ...(json?.fare && typeof json.fare === 'object'
                      ? {fare: json.fare}
                      : {}),
                    ...(typeof json?.trackingShareToken === 'string'
                      ? {trackingShareToken: json.trackingShareToken}
                      : {}),
                    ...(typeof json?.driverShareToken === 'string'
                      ? {driverShareToken: json.driverShareToken}
                      : {}),
                  }
                : t
            )
          );
        })
        .catch(() => {
          setSyncError('Could not save booking to server.');
        });

      if (payload.paymentMethod === 'wallet' && fare.total > 0) {
        const wTx: WalletTransaction = {
          id: `wt-${Date.now()}`,
          title: `Parcel booking ${bookingId}`,
          amount: -fare.total,
          createdAt: new Date().toISOString(),
          method: 'PortLug Wallet',
        };
        setWalletTransactions((prev) => [wTx, ...prev]);
        void apiMutate('/api/wallet', {
          method: 'POST',
          body: JSON.stringify(wTx),
        });
      }

      if (fare.coinsDiscount > 0) {
        const cTx: CoinTransaction = {
          id: `ct-${Date.now()}`,
          label: `Redeemed on ${bookingId}`,
          coins: -fare.coinsDiscount,
          createdAt: new Date().toISOString(),
        };
        setCoinHistory((prev) => [cTx, ...prev]);
        void apiMutate('/api/coins', {
          method: 'POST',
          body: JSON.stringify(cTx),
        });
      }

      if (activePassPlan && fare.passDiscount > 0) {
        const nextPass: PowerPassState = {
          ...passState,
          tripsRemaining: Math.max(0, passState.tripsRemaining - 1),
          totalSaved: passState.totalSaved + fare.passDiscount,
        };
        setPassState(nextPass);
        void apiMutate('/api/profile', {
          method: 'PATCH',
          body: JSON.stringify({passState: nextPass}),
        });
      }

      if (fare.couponDiscount > 0) {
        setAppliedCouponCode(null);
        void apiMutate('/api/profile', {
          method: 'PATCH',
          body: JSON.stringify({appliedCouponCode: null}),
        });
      }

      pushNotification(
        `Parcel ${bookingId} booked`,
        `${vehicle.name} requested. Tap Yes once your load is filled to start transit.`,
        'booking'
      );

      setFocusedTripId(bookingId);
      setPickingTarget(null);
      setActiveTab('parcel');
    },
    [
      pickup,
      stop,
      drop,
      routeSummary,
      selectedVehicleId,
      activePassPlan,
      appliedCoupon,
      passState,
      apiMutate,
      pushNotification,
    ]
  );

  const handleCopyTrackingLink = useCallback(async (): Promise<
    string | null
  > => {
    if (!focusedTripId) return null;
    const target = trips.find((t) => t.id === focusedTripId);
    let token = target?.trackingShareToken ?? null;
    if (!token) {
      try {
        const res = await authFetch(
          `/api/trips/${encodeURIComponent(focusedTripId)}/share-token`,
          {method: 'POST'}
        );
        if (!res.ok) return null;
        const json = await res.json();
        token =
          typeof json?.trackingShareToken === 'string'
            ? json.trackingShareToken
            : null;
        if (token) {
          setTrips((prev) =>
            prev.map((t) =>
              t.id === focusedTripId ? {...t, trackingShareToken: token} : t
            )
          );
        }
      } catch {
        return null;
      }
    }
    if (!token) return null;
    return `${window.location.origin}/?track=${token}`;
  }, [focusedTripId, trips]);

  const handleCopyDriverLink = useCallback(async (): Promise<string | null> => {
    if (!focusedTripId) return null;
    const target = trips.find((t) => t.id === focusedTripId);
    let token = target?.driverShareToken ?? null;
    if (!token) {
      try {
        const res = await authFetch(
          `/api/trips/${encodeURIComponent(focusedTripId)}/driver-token`,
          {method: 'POST'}
        );
        if (!res.ok) return null;
        const json = await res.json();
        token =
          typeof json?.driverShareToken === 'string'
            ? json.driverShareToken
            : null;
        if (token) {
          setTrips((prev) =>
            prev.map((t) =>
              t.id === focusedTripId ? {...t, driverShareToken: token} : t
            )
          );
        }
      } catch {
        return null;
      }
    }
    if (!token) return null;
    return `${window.location.origin}/?driver=${token}`;
  }, [focusedTripId, trips]);

  const handleRotateDriverLink = useCallback(async (): Promise<string | null> => {
    if (!focusedTripId) return null;
    try {
      const res = await authFetch(
        `/api/trips/${encodeURIComponent(focusedTripId)}/rotate-driver-token`,
        {method: 'POST'}
      );
      if (!res.ok) return null;
      const json = await res.json();
      const token =
        typeof json?.driverShareToken === 'string'
          ? json.driverShareToken
          : null;
      if (!token) return null;
      setTrips((prev) =>
        prev.map((t) =>
          t.id === focusedTripId ? {...t, driverShareToken: token} : t
        )
      );
      pushNotification(
        'Driver link refreshed',
        'The previous driver link has been revoked and a new private link copied.',
        'safety'
      );
      return `${window.location.origin}/?driver=${token}`;
    } catch {
      return null;
    }
  }, [focusedTripId, pushNotification]);

  const handleToggleBroadcastGps = useCallback(() => {
    if (isBroadcastingGps) {
      if (gpsWatchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
        gpsWatchIdRef.current = null;
      }
      setIsBroadcastingGps(false);
      setGpsBroadcastError(null);
      return;
    }
    if (!focusedTripId) return;
    if (!navigator.geolocation) {
      setGpsBroadcastError('GPS is not supported on this device/browser.');
      return;
    }

    setGpsBroadcastError(null);
    setIsBroadcastingGps(true);
    lastGpsPushAtRef.current = 0;

    const tripId = focusedTripId;
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const now = Date.now();
        if (now - lastGpsPushAtRef.current < 2500) return;
        lastGpsPushAtRef.current = now;

        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const heading =
          typeof position.coords.heading === 'number' &&
          Number.isFinite(position.coords.heading)
            ? position.coords.heading
            : null;
        const speedKmh =
          typeof position.coords.speed === 'number' &&
          Number.isFinite(position.coords.speed) &&
          position.coords.speed >= 0
            ? position.coords.speed * 3.6
            : null;

        const optimisticLoc = {
          lat,
          lng,
          heading,
          speedKmh,
          updatedAt: new Date().toISOString(),
        };

        setTrips((prev) =>
          prev.map((t) =>
            t.id === tripId ? {...t, liveLocation: optimisticLoc} : t
          )
        );

        void authFetch(`/api/trips/${encodeURIComponent(tripId)}/location`, {
          method: 'POST',
          body: JSON.stringify({lat, lng, heading, speedKmh}),
        })
          .then(async (res) => {
            if (!res.ok) throw new Error('Unable to upload GPS position.');
            const json = await res.json();
            if (json?.liveLocation) {
              setTrips((prev) =>
                prev.map((t) =>
                  t.id === tripId ? {...t, liveLocation: json.liveLocation} : t
                )
              );
            }
            setGpsBroadcastError(null);
          })
          .catch(() => {
            setGpsBroadcastError('Temporary issue sending GPS update.');
          });
      },
      () => {
        setGpsBroadcastError(
          'Location permission denied. Enable GPS access to broadcast live location.'
        );
        setIsBroadcastingGps(false);
        if (gpsWatchIdRef.current !== null && navigator.geolocation) {
          navigator.geolocation.clearWatch(gpsWatchIdRef.current);
          gpsWatchIdRef.current = null;
        }
      },
      {enableHighAccuracy: true, maximumAge: 2000, timeout: 10000}
    );

    gpsWatchIdRef.current = watchId;
  }, [isBroadcastingGps, focusedTripId]);

  const handleConfirmLoadFilled = useCallback(
    (filled: boolean) => {
      if (!focusedTripId) return;
      const target = trips.find((t) => t.id === focusedTripId);
      if (!target) return;

      const confirmedAt = new Date().toISOString();
      const nextStatus: TripStatus = filled ? 'in_transit' : 'arrived_pickup';
      const nextLoad = filled ? 'yes' : 'no';
      const updatedTrip: TripBooking = {
        ...target,
        status: nextStatus,
        loadConfirmed: nextLoad,
        loadConfirmedAt: confirmedAt,
      };

      setTrips((prev) =>
        prev.map((trip) => (trip.id === focusedTripId ? updatedTrip : trip))
      );

      void apiMutate(`/api/trips/${encodeURIComponent(focusedTripId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          loadConfirmed: nextLoad,
          payload: updatedTrip,
        }),
      });

      pushNotification(
        filled
          ? `Load filled confirmed (${target.id})`
          : `Waiting for load (${target.id})`,
        filled
          ? 'Your trip is now in transit with live route tracking.'
          : 'Marked as not filled yet. Tap Yes once loading is complete.',
        'booking'
      );
    },
    [focusedTripId, trips, apiMutate, pushNotification]
  );

  const handleAdvanceStatus = useCallback(() => {
    if (!focusedTripId) return;
    const target = trips.find((t) => t.id === focusedTripId);
    if (!target) return;
    const nextStatus = NEXT_STATUS[target.status];
    const updatedTrip: TripBooking = {...target, status: nextStatus};

    setTrips((prev) =>
      prev.map((trip) => (trip.id === focusedTripId ? updatedTrip : trip))
    );

    void apiMutate(`/api/trips/${encodeURIComponent(focusedTripId)}`, {
      method: 'PATCH',
      body: JSON.stringify({status: nextStatus, payload: updatedTrip}),
    });

    if (nextStatus === 'completed') {
      const cTx: CoinTransaction = {
        id: `ct-${Date.now()}`,
        label: `Completed parcel ${target.id}`,
        coins: 25,
        createdAt: new Date().toISOString(),
      };
      setCoinHistory((prev) => [cTx, ...prev]);
      void apiMutate('/api/coins', {
        method: 'POST',
        body: JSON.stringify(cTx),
      });
      pushNotification(
        `Delivered ${target.id}`,
        'You earned +25 PortLug Coins. Receipt is saved in My Parcels.',
        'reward'
      );
    }
  }, [focusedTripId, trips, apiMutate, pushNotification]);

  const handleCancelTrip = useCallback(() => {
    if (!focusedTripId) return;
    const target = trips.find((t) => t.id === focusedTripId);
    if (!target) return;
    const updatedTrip: TripBooking = {...target, status: 'cancelled'};

    setTrips((prev) =>
      prev.map((trip) => (trip.id === focusedTripId ? updatedTrip : trip))
    );

    void apiMutate(`/api/trips/${encodeURIComponent(focusedTripId)}`, {
      method: 'PATCH',
      body: JSON.stringify({status: 'cancelled', payload: updatedTrip}),
    });

    if (target.paymentMethod === 'wallet' && target.fare.total > 0) {
      const refundTx: WalletTransaction = {
        id: `wt-${Date.now()}`,
        title: `Refund for ${target.id}`,
        amount: target.fare.total,
        createdAt: new Date().toISOString(),
        method: 'PortLug Wallet Refund',
      };
      setWalletTransactions((prev) => [refundTx, ...prev]);
      void apiMutate('/api/wallet', {
        method: 'POST',
        body: JSON.stringify(refundTx),
      });
    }

    pushNotification(
      `Cancelled ${target.id}`,
      'Booking cancelled. Any wallet payment has been refunded.',
      'booking'
    );
  }, [focusedTripId, trips, apiMutate, pushNotification]);

  const handleBookAnother = useCallback(() => {
    setFocusedTripId(null);
    setPickup(null);
    setStop(null);
    setDrop(null);
    setHasStopField(false);
    setRouteSummary(null);
    setRouteError(null);
    setTransitProgress(0);
  }, []);

  const handleRebook = useCallback((trip: TripBooking) => {
    setFocusedTripId(null);
    setPickup(trip.pickup);
    setStop(trip.stop);
    setHasStopField(Boolean(trip.stop));
    setDrop(trip.drop);
    setSelectedVehicleId(trip.vehicleId);
    setActiveTab('parcel');
  }, []);

  const handleAddMoney = useCallback(
    (amount: number) => {
      const tx: WalletTransaction = {
        id: `wt-${Date.now()}`,
        title: 'Wallet top-up',
        amount,
        createdAt: new Date().toISOString(),
        method: 'UPI Top-Up',
      };
      setWalletTransactions((prev) => [tx, ...prev]);
      void apiMutate('/api/wallet', {
        method: 'POST',
        body: JSON.stringify(tx),
      });
      pushNotification(
        'Wallet topped up',
        `₹${amount.toLocaleString('en-IN')} added to your PortLug Wallet.`,
        'account'
      );
    },
    [apiMutate, pushNotification]
  );

  const handleActivatePlan = useCallback(
    (plan: PowerPassPlan) => {
      const tx: WalletTransaction = {
        id: `wt-${Date.now()}`,
        title: `Activated ${plan.name}`,
        amount: -plan.price,
        createdAt: new Date().toISOString(),
        method: 'PortLug Wallet',
      };
      setWalletTransactions((prev) => [tx, ...prev]);
      void apiMutate('/api/wallet', {
        method: 'POST',
        body: JSON.stringify(tx),
      });

      const now = new Date();
      const expiry = new Date(
        now.getTime() + plan.durationDays * 24 * 60 * 60 * 1000
      );
      const nextPass: PowerPassState = {
        activePlanId: plan.id,
        activatedAt: now.toISOString(),
        expiresAt: expiry.toISOString(),
        tripsRemaining: plan.maxTrips,
        totalSaved: passState.totalSaved,
      };
      setPassState(nextPass);
      void apiMutate('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({passState: nextPass}),
      });
      pushNotification(
        `${plan.name} activated`,
        plan.discountScope === 'ride'
          ? `Save ${plan.distanceDiscountPct}% on your next ${plan.maxTrips} rides this month.`
          : `Save ${plan.distanceDiscountPct}% on distance charges for your next ${plan.maxTrips} trips.`,
        'pass'
      );
    },
    [passState.totalSaved, apiMutate, pushNotification]
  );

  // Public mobile live vehicle tracker (opened via shared ?track=<token> link)
  if (shareTrackToken) {
    if (!MAPS_API_KEY) {
      return <SharedTrackerView token={shareTrackToken} />;
    }
    return (
      <APIProvider apiKey={MAPS_API_KEY} language="en">
        <SharedTrackerView token={shareTrackToken} />
      </APIProvider>
    );
  }

  // Private assigned driver job sheet (opened via ?driver=<token> link)
  if (driverJobToken) {
    if (!MAPS_API_KEY) {
      return <DriverJobView token={driverJobToken} />;
    }
    return (
      <APIProvider apiKey={MAPS_API_KEY} language="en">
        <DriverJobView token={driverJobToken} />
      </APIProvider>
    );
  }

  // Auth Readiness Gate
  if (!authReady || (firebaseUser && dataLoading)) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="text-xl font-extrabold tracking-tight text-[#111315]">
            PortLug
          </div>
          <Loader2 className="w-5 h-5 animate-spin text-[#5C6066]" />
        </div>
      </div>
    );
  }

  // Google Sign-In Gate
  if (!firebaseUser || !user) {
    return <RegistrationScreen externalError={authError} />;
  }

  const unreadNotifs = notifications.filter((n) => !n.read).length;
  const navItems: Array<{id: AppTab; label: string}> = [
    {id: 'parcel', label: 'Parcel'},
    {id: 'fleet', label: 'Fleet'},
    {id: 'parcels', label: 'My Parcels'},
    {id: 'profile', label: 'Profile'},
  ];

  const appShell = (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#111315]">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {syncError && (
        <div className="bg-[#FEF2F2] border-b border-[#FECACA] text-[#991B1B] px-4 py-2 text-xs flex items-center justify-between">
          <span>{syncError}</span>
          <button
            type="button"
            onClick={() => setSyncError(null)}
            className="font-semibold underline cursor-pointer whitespace-nowrap ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Strict 3-zone Top Bar Contract: Brand — 4 Sections — 1 Action */}
      <header className="sticky top-0 z-40 h-14 bg-white border-b border-[#E4E4E0] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        <a
          href="#parcel"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('parcel');
          }}
          className="text-lg font-extrabold tracking-tight text-[#111315] whitespace-nowrap shrink-0"
        >
          PortLug
        </a>

        <nav className="flex items-center gap-4 sm:gap-7">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-4 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'text-[#111315]'
                    : 'text-[#5C6066] hover:text-[#111315]'
                }`}
              >
                {item.label}
                {item.id === 'profile' && unreadNotifs > 0
                  ? ` (${unreadNotifs})`
                  : ''}
                {active && (
                  <span
                    className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#111315]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden sm:flex items-center shrink-0">
          <button
            type="button"
            onClick={() => {
              if (anyActiveTrip) {
                setFocusedTripId(anyActiveTrip.id);
              } else {
                setFocusedTripId(null);
              }
              setActiveTab('parcel');
            }}
            className="px-4 py-2 rounded-lg bg-[#F5B800] hover:bg-[#E0A800] text-[#111315] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {anyActiveTrip ? 'Track Active' : 'Book Parcel'}
          </button>
        </div>
      </header>

      {geoNotice && (
        <div className="bg-[#FFFBEB] border-b border-[#FDE68A] text-[#92400E] px-4 py-2 text-xs flex items-center justify-between">
          <span>{geoNotice}</span>
          <button
            type="button"
            onClick={() => setGeoNotice(null)}
            className="font-semibold underline cursor-pointer whitespace-nowrap ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Section 1: Parcel (Full Map + Where-to-Where) */}
      {activeTab === 'parcel' && (
        <main className="flex-1 flex flex-col-reverse lg:flex-row lg:h-[calc(100vh-56px)] lg:overflow-hidden">
          <section className="w-full lg:w-[440px] lg:shrink-0 lg:h-full overflow-hidden">
            {focusedTrip ? (
              <ActiveTripPanel
                trip={focusedTrip}
                clientProfile={user}
                onAdvanceStatus={handleAdvanceStatus}
                onConfirmLoadFilled={handleConfirmLoadFilled}
                onCancelTrip={handleCancelTrip}
                onBookAnother={handleBookAnother}
                onCopyTrackingLink={handleCopyTrackingLink}
                onCopyDriverLink={handleCopyDriverLink}
                onRotateDriverLink={handleRotateDriverLink}
                onOpenSettings={() => {
                  setProfileSection('settings');
                  setActiveTab('profile');
                }}
                isBroadcastingGps={isBroadcastingGps}
                gpsBroadcastError={gpsBroadcastError}
                onToggleBroadcastGps={handleToggleBroadcastGps}
              />
            ) : (
              <BookingPanel
                pickup={pickup}
                stop={stop}
                drop={drop}
                onPickupChange={setPickup}
                onStopChange={setStop}
                onDropChange={setDrop}
                onSwapLocations={() => {
                  setPickup(drop);
                  setDrop(pickup);
                }}
                hasStopField={hasStopField}
                onToggleStopField={setHasStopField}
                pickingTarget={pickingTarget}
                onSetPickingTarget={setPickingTarget}
                savedAddresses={savedAddresses}
                biasCenter={pickup?.location}
                routeSummary={routeSummary}
                routeLoading={routeLoading}
                routeError={routeError}
                selectedVehicleId={selectedVehicleId}
                onSelectVehicleId={setSelectedVehicleId}
                activePassPlan={activePassPlan}
                appliedCoupon={appliedCoupon}
                onOpenRewards={() => {
                  setProfileSection('rewards');
                  setActiveTab('profile');
                }}
                coinBalance={coinBalance}
                useCoins={autoRedeemCoins}
                onToggleUseCoins={(next) => {
                  setAutoRedeemCoins(next);
                  void apiMutate('/api/profile', {
                    method: 'PATCH',
                    body: JSON.stringify({autoRedeemCoins: next}),
                  });
                }}
                walletBalance={walletBalance}
                defaultPayment={preferences.defaultPayment}
                onConfirmBooking={handleConfirmBooking}
              />
            )}
          </section>

          <section className="w-full h-[380px] sm:h-[440px] lg:h-full lg:flex-1 relative">
            {MAPS_API_KEY ? (
              <LiveMapCanvas
                pickup={mapPickup}
                stop={mapStop}
                drop={mapDrop}
                pickingTarget={focusedTrip ? null : pickingTarget}
                onMapPick={handleMapPick}
                onLocateUser={handleLocateUser}
                isLocating={isLocating}
                onRouteComputed={setRouteSummary}
                onRouteError={setRouteError}
                onRouteLoading={setRouteLoading}
                routeSummary={routeSummary}
                activeTripStatus={focusedTrip?.status ?? null}
                driverPosition={driverPosition}
                driverVehicleLabel={
                  focusedTrip
                    ? `${getVehicleById(focusedTrip.vehicleId).shortName} · ${
                        focusedTrip.driver.vehicleNumber
                      }`
                    : undefined
                }
                driverHeading={focusedTrip?.liveLocation?.heading ?? null}
                driverSpeedKmh={focusedTrip?.liveLocation?.speedKmh ?? null}
                locationUpdatedAt={focusedTrip?.liveLocation?.updatedAt ?? null}
                isLiveGps={Boolean(focusedTrip?.liveLocation)}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-[#ECECE7] p-8 text-center">
                <div className="max-w-sm bg-white border border-[#E4E4E0] rounded-2xl p-6">
                  <h2 className="text-base font-bold text-[#111315]">
                    Google Maps key not configured
                  </h2>
                  <p className="text-xs text-[#5C6066] mt-2 leading-relaxed">
                    Configure VITE_GOOGLE_MAPS_API_KEY in your environment to
                    enable live maps, address search, and route fare estimates.
                  </p>
                </div>
              </div>
            )}
          </section>
        </main>
      )}

      {/* Section 2: Fleet */}
      {activeTab === 'fleet' && (
        <main className="flex-1">
          <FleetView
            onSelectForBooking={(id) => {
              setSelectedVehicleId(id);
              setFocusedTripId(null);
              setActiveTab('parcel');
            }}
          />
        </main>
      )}

      {/* Section 3: My Parcels */}
      {activeTab === 'parcels' && (
        <main className="flex-1">
          <TripsView
            trips={trips}
            onRebook={handleRebook}
            onTrackActive={(tripId) => {
              setFocusedTripId(tripId);
              setActiveTab('parcel');
            }}
            onDeleteTrip={(tripId) => {
              setTrips((prev) => prev.filter((t) => t.id !== tripId));
              if (focusedTripId === tripId) setFocusedTripId(null);
              void apiMutate(`/api/trips/${encodeURIComponent(tripId)}`, {
                method: 'DELETE',
              });
            }}
            onGoToBook={() => {
              setFocusedTripId(null);
              setActiveTab('parcel');
            }}
          />
        </main>
      )}

      {/* Section 4: Profile (11 Sub-Sections) */}
      {activeTab === 'profile' && (
        <main className="flex-1">
          <ProfileView
            user={user}
            activeSection={profileSection}
            onSelectSection={setProfileSection}
            trips={trips}
            walletBalance={walletBalance}
            walletTransactions={walletTransactions}
            coinBalance={coinBalance}
            coinHistory={coinHistory}
            autoRedeemCoins={autoRedeemCoins}
            onToggleAutoRedeemCoins={(next) => {
              setAutoRedeemCoins(next);
              void apiMutate('/api/profile', {
                method: 'PATCH',
                body: JSON.stringify({autoRedeemCoins: next}),
              });
            }}
            appliedCouponCode={appliedCouponCode}
            onApplyCoupon={(code) => {
              setAppliedCouponCode(code);
              void apiMutate('/api/profile', {
                method: 'PATCH',
                body: JSON.stringify({appliedCouponCode: code}),
              });
              if (code) {
                pushNotification(
                  `Coupon ${code} ready`,
                  'Your discount will be applied automatically on your next parcel booking.',
                  'reward'
                );
              }
            }}
            passState={passState}
            onActivatePlan={handleActivatePlan}
            onCancelPass={() => {
              setPassState(INITIAL_PASS_STATE);
              void apiMutate('/api/profile', {
                method: 'PATCH',
                body: JSON.stringify({passState: INITIAL_PASS_STATE}),
              });
              pushNotification(
                'PowerPass cancelled',
                'Your membership has been cancelled.',
                'pass'
              );
            }}
            notifications={notifications}
            onMarkAllNotificationsRead={() => {
              setNotifications((prev) => prev.map((n) => ({...n, read: true})));
              void apiMutate('/api/notifications/read', {
                method: 'PATCH',
                body: JSON.stringify({}),
              });
            }}
            onMarkNotificationRead={(id) => {
              setNotifications((prev) =>
                prev.map((n) => (n.id === id ? {...n, read: true} : n))
              );
              void apiMutate('/api/notifications/read', {
                method: 'PATCH',
                body: JSON.stringify({id}),
              });
            }}
            onClearNotifications={() => {
              setNotifications([]);
              void apiMutate('/api/notifications', {method: 'DELETE'});
            }}
            claims={claims}
            onSubmitClaim={(payload) => {
              const claim: ClaimRecord = {
                ...payload,
                id: `CLM-${Math.floor(1000 + Math.random() * 9000)}`,
                status: 'under_review',
                createdAt: new Date().toISOString(),
              };
              setClaims((prev) => [claim, ...prev]);
              void apiMutate('/api/claims', {
                method: 'POST',
                body: JSON.stringify(claim),
              });
              pushNotification(
                `Claim ${claim.id} submitted`,
                `We are reviewing your ${payload.issueType} claim for trip ${payload.tripId}.`,
                'claim'
              );
            }}
            contacts={contacts}
            onAddContact={(c) => {
              const contact: EmergencyContact = {...c, id: `ec-${Date.now()}`};
              setContacts((prev) => [contact, ...prev]);
              void apiMutate('/api/contacts', {
                method: 'POST',
                body: JSON.stringify(contact),
              });
            }}
            onDeleteContact={(id) => {
              setContacts((prev) => prev.filter((c) => c.id !== id));
              void apiMutate(`/api/contacts/${encodeURIComponent(id)}`, {
                method: 'DELETE',
              });
            }}
            onTriggerSafetyLog={() =>
              pushNotification(
                'SOS safety alert logged',
                contacts.length > 0
                  ? `Preview alert prepared for ${contacts.length} trusted contact(s).`
                  : 'Add trusted emergency contacts in Profile → Safety.',
                'safety'
              )
            }
            tickets={tickets}
            onCreateTicket={(subject, message) => {
              const ticket: SupportTicket = {
                id: `TKT-${Math.floor(1000 + Math.random() * 9000)}`,
                subject,
                message,
                createdAt: new Date().toISOString(),
                status: 'open',
              };
              setTickets((prev) => [ticket, ...prev]);
              void apiMutate('/api/tickets', {
                method: 'POST',
                body: JSON.stringify(ticket),
              });
              pushNotification(
                `Support ticket ${ticket.id}`,
                `Received: "${subject}".`,
                'account'
              );
            }}
            referralCount={referralCount}
            onSimulateReferral={() => {
              const nextCount = referralCount + 1;
              setReferralCount(nextCount);
              void apiMutate('/api/profile', {
                method: 'PATCH',
                body: JSON.stringify({referralCount: nextCount}),
              });
              const cTx: CoinTransaction = {
                id: `ct-${Date.now()}`,
                label: 'Referral bonus earned',
                coins: 50,
                createdAt: new Date().toISOString(),
              };
              setCoinHistory((prev) => [cTx, ...prev]);
              void apiMutate('/api/coins', {
                method: 'POST',
                body: JSON.stringify(cTx),
              });
              pushNotification(
                '+50 PortLug Coins earned',
                'A friend signed up with your referral code.',
                'reward'
              );
            }}
            preferences={preferences}
            onUpdateProfile={(updates) => {
              setUser((prev) => (prev ? {...prev, ...updates} : prev));
              void apiMutate('/api/profile', {
                method: 'PATCH',
                body: JSON.stringify(updates),
              });
            }}
            onUpdatePreferences={(updates) => {
              const nextPrefs = {...preferences, ...updates};
              setPreferences(nextPrefs);
              void apiMutate('/api/profile', {
                method: 'PATCH',
                body: JSON.stringify({preferences: nextPrefs}),
              });
            }}
            onAddMoney={handleAddMoney}
            onSelectDefaultPayment={(method) => {
              const nextPrefs = {...preferences, defaultPayment: method};
              setPreferences(nextPrefs);
              void apiMutate('/api/profile', {
                method: 'PATCH',
                body: JSON.stringify({preferences: nextPrefs}),
              });
            }}
            onOpenFullParcels={() => setActiveTab('parcels')}
            onTrackActive={(tripId) => {
              setFocusedTripId(tripId);
              setActiveTab('parcel');
            }}
            onRebook={handleRebook}
            onLogout={() => {
              void logOutFirebase();
              setActiveTab('parcel');
            }}
            onClearData={() => {
              setTrips([]);
              setClaims([]);
              setTickets([]);
              setFocusedTripId(null);
              void apiMutate('/api/reset-history', {method: 'POST'});
            }}
          />
        </main>
      )}
    </div>
  );

  if (!MAPS_API_KEY) {
    return appShell;
  }

  return (
    <APIProvider apiKey={MAPS_API_KEY} language="en">
      {appShell}
    </APIProvider>
  );
}
