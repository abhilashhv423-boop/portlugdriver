import {useState} from 'react';
import {AlertCircle, Loader2, ShieldCheck} from 'lucide-react';
import {signInWithGoogle} from '../lib/firebase';
import {VehicleImage} from './VehicleImage';

interface RegistrationScreenProps {
  externalError?: string | null;
}

export function RegistrationScreen({externalError}: RegistrationScreenProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setError(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as {code: unknown}).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Sign-in popup was closed before completing login.');
      } else if (code === 'auth/popup-blocked') {
        setError(
          'Your browser blocked the Google Sign-In popup. Allow popups and try again.'
        );
      } else {
        setError('Could not sign in with Google right now. Please try again.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const displayError = error || externalError;

  return (
    <div className="min-h-screen bg-[#F7F7F5] flex flex-col lg:flex-row">
      {/* Brand showcase panel */}
      <div className="lg:w-[50%] bg-[#111315] text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between gap-10">
        <div>
          <div className="text-2xl font-extrabold tracking-tight text-white">
            PortLug
          </div>
          <h1 className="mt-10 text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] [text-wrap:balance]">
            Trucks & luggage moved on demand.
          </h1>
          <p className="mt-4 text-base text-[#B6BAC2] max-w-md leading-relaxed">
            Book cargo bikes, 3-wheeler loaders, luggage vans, pickups, and
            14–32 ft heavy lorries with live Google Maps routing, upfront fares,
            and instant Yes/No load confirmation.
          </p>
        </div>

        <div className="rounded-2xl overflow-hidden border border-white/10 bg-[#1B1E23] max-w-lg">
          <div className="aspect-[16/9] bg-[#F2F2EE] overflow-hidden">
            <VehicleImage
              src="/assets/aistudio/image_bb3d1695.png"
              alt="PortLug 17ft open lorry ready for heavy freight transport"
              className="w-full h-full"
            />
          </div>
          <div className="p-5 grid grid-cols-3 gap-4 border-t border-white/10">
            <div>
              <div className="text-lg font-extrabold font-mono tabular-nums text-[#F5B800]">
                10
              </div>
              <div className="text-xs text-[#B6BAC2]">Lorries & vans</div>
            </div>
            <div>
              <div className="text-lg font-extrabold font-mono tabular-nums text-white">
                ₹45
              </div>
              <div className="text-xs text-[#B6BAC2]">Starting fare</div>
            </div>
            <div>
              <div className="text-lg font-extrabold font-mono tabular-nums text-white">
                100
              </div>
              <div className="text-xs text-[#B6BAC2]">Welcome coins</div>
            </div>
          </div>
        </div>
      </div>

      {/* Google Sign-In panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-md bg-white border border-[#E4E4E0] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#111315]">
              Welcome to PortLug
            </h2>
            <p className="text-sm text-[#5C6066] mt-1.5 leading-relaxed">
              Sign in with your Google account to book parcels, sync your trips,
              and manage your wallet, rewards, and PowerPass across devices.
            </p>
          </div>

          {displayError && (
            <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B] flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
              <span>{displayError}</span>
            </div>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleGoogleSignIn()}
            className="w-full h-12 rounded-xl bg-[#111315] hover:bg-[#23262B] disabled:bg-[#E4E4E0] disabled:text-[#8C9096] text-white text-sm font-bold flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {signingIn ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#F5B800]" />
                <span>Opening Google Sign-In…</span>
              </>
            ) : (
              <>
                <svg
                  className="w-4 h-4 shrink-0"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c6.9 0 9.1-4.8 9.1-7.3 0-.5-.1-.9-.1-1.3H12z"
                  />
                  <path
                    fill="#34A853"
                    d="M3.6 7.3l3.2 2.3C7.7 7.4 9.7 6 12 6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 8.3 2.5 5.1 4.6 3.6 7.3z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M12 21.5c2.5 0 4.7-.8 6.3-2.3l-2.9-2.4c-.8.6-1.9 1.1-3.4 1.1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5C4.8 19.4 8.1 21.5 12 21.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M21.1 14.2c0-.5-.1-.9-.1-1.3H12v3.9h5.5c-.3 1.4-1.1 2.4-2.1 3l2.9 2.4c1.7-1.6 2.8-4 2.8-8z"
                  />
                </svg>
                <span>Continue with Google</span>
              </>
            )}
          </button>

          <div className="pt-2 border-t border-[#E4E4E0] space-y-2.5 text-xs text-[#5C6066]">
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#111315] shrink-0 mt-0.5" />
              <span>
                Your trips, wallet balance, PortLug Coins, and preferences are
                saved securely to your account.
              </span>
            </div>
            <p className="pl-6 text-[11px] text-[#7A7E85]">
              New accounts automatically receive 100 PortLug Coins and ₹100
              welcome wallet credit.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
