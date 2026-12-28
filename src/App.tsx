import {useCallback, useEffect, useRef, useState} from 'react';
import {APIProvider} from '@vis.gl/react-google-maps';
import {onAuthStateChanged, type User} from 'firebase/auth';
import {Loader2} from 'lucide-react';
import {DriverDashboard} from './components/driver/DriverDashboard';
import {DriverOnboarding} from './components/driver/DriverOnboarding';
import {DriverSignIn} from './components/driver/DriverSignIn';
import {auth, authFetch, logOutFirebase} from './lib/firebase';
import type {DriverProfile, DriverRegistrationPayload} from './types';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [driver, setDriver] = useState<DriverProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [isBroadcastingGps, setIsBroadcastingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const gpsWatchRef = useRef<number | null>(null);
  const lastPushRef = useRef<number>(0);

  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  useEffect(() => {
    return () => {
      if (gpsWatchRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchRef.current);
        gpsWatchRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setFirebaseUser(nextUser);
      setAuthError(null);

      if (!nextUser) {
        setDriver(null);
        setLoadingProfile(false);
        setAuthReady(true);
        if (gpsWatchRef.current !== null && navigator.geolocation) {
          navigator.geolocation.clearWatch(gpsWatchRef.current);
          gpsWatchRef.current = null;
        }
        setIsBroadcastingGps(false);
        return;
      }

      setLoadingProfile(true);
      try {
        const res = await authFetch('/api/driver/me');
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body?.error || 'Could not load driver profile.');
        }
        const json = await res.json();
        setDriver(json.driver as DriverProfile);
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'Unable to load driver account.'
        );
        setDriver(null);
      } finally {
        setLoadingProfile(false);
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  const handleSubmitRegistration = useCallback(
    async (payload: DriverRegistrationPayload) => {
      const res = await authFetch('/api/driver/register', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || 'Could not submit registration.');
      }
      const json = await res.json();
      setDriver(json.driver as DriverProfile);
    },
    []
  );

  const handlePatchProfile = useCallback(
    async (patch: Partial<DriverRegistrationPayload>) => {
      const res = await authFetch('/api/driver/profile', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || 'Could not save changes.');
      }
      const json = await res.json();
      setDriver(json.driver as DriverProfile);
    },
    []
  );

  const handleToggleDuty = useCallback(async (nextOnline: boolean) => {
    const res = await authFetch('/api/driver/duty', {
      method: 'PATCH',
      body: JSON.stringify({isOnline: nextOnline}),
    });
    if (!res.ok) return;
    const json = await res.json();
    setDriver(json.driver as DriverProfile);
  }, []);

  const handleToggleGps = useCallback(() => {
    if (isBroadcastingGps) {
      if (gpsWatchRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchRef.current);
        gpsWatchRef.current = null;
      }
      setIsBroadcastingGps(false);
      setGpsError(null);
      return;
    }

    if (!navigator.geolocation) {
      setGpsError('GPS is not supported on this device/browser.');
      return;
    }

    setGpsError(null);
    setIsBroadcastingGps(true);
    lastPushRef.current = 0;

    gpsWatchRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const now = Date.now();
        if (now - lastPushRef.current < 2500) return;
        lastPushRef.current = now;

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

        void authFetch('/api/driver/location', {
          method: 'POST',
          body: JSON.stringify({lat, lng, heading, speedKmh}),
        })
          .then(async (res) => {
            if (!res.ok) return;
            const json = await res.json();
            if (json?.liveLocation) {
              setDriver((prev) =>
                prev ? {...prev, liveLocation: json.liveLocation} : prev
              );
            }
          })
          .catch(() => {});
      },
      () => {
        setGpsError(
          'Location permission denied. Enable GPS access to broadcast live position.'
        );
        setIsBroadcastingGps(false);
        if (gpsWatchRef.current !== null && navigator.geolocation) {
          navigator.geolocation.clearWatch(gpsWatchRef.current);
          gpsWatchRef.current = null;
        }
      },
      {enableHighAccuracy: true, maximumAge: 2000, timeout: 10000}
    );
  }, [isBroadcastingGps]);

  const handleSignOut = useCallback(() => {
    void logOutFirebase();
  }, []);

  if (!authReady || (firebaseUser && loadingProfile)) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex flex-col items-center justify-center gap-3">
        <div className="text-xl font-extrabold text-[#111315]">
          PortLug <span className="text-[#B45309]">Driver</span>
        </div>
        <Loader2 className="w-5 h-5 animate-spin text-[#5C6066]" />
      </div>
    );
  }

  if (!firebaseUser || !driver) {
    return <DriverSignIn externalError={authError} />;
  }

  if (!driver.onboardingCompleted) {
    return (
      <DriverOnboarding
        profile={driver}
        onSubmit={handleSubmitRegistration}
        onSignOut={handleSignOut}
      />
    );
  }

  const dashboard = (
    <div className="min-h-screen flex flex-col">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs text-center">
          Google Maps Platform quota reached. If you are the app owner, visit{' '}
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-semibold"
          >
            maps developer site
          </a>{' '}
          for instructions to update your account.
        </div>
      )}
      <DriverDashboard
        profile={driver}
        mapsAvailable={Boolean(MAPS_API_KEY)}
        isBroadcastingGps={isBroadcastingGps}
        gpsError={gpsError}
        onToggleDuty={handleToggleDuty}
        onToggleGps={handleToggleGps}
        onPatchProfile={handlePatchProfile}
        onSignOut={handleSignOut}
      />
    </div>
  );

  if (!MAPS_API_KEY) return dashboard;

  return (
    <APIProvider apiKey={MAPS_API_KEY} language="en">
      {dashboard}
    </APIProvider>
  );
}
