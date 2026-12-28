import {useState} from 'react';
import {
  FileText,
  Loader2,
  ShieldCheck,
  Truck,
  UserCheck,
} from 'lucide-react';
import {signInWithGoogle} from '../../lib/firebase';

export function DriverSignIn({
  externalError,
}: {
  externalError?: string | null;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not complete Google Sign-In. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111315] grid grid-cols-1 lg:grid-cols-12">
      {/* Left: Hero Showcase */}
      <div className="lg:col-span-7 bg-[#111315] text-white flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#F5B800] text-[#111315] flex items-center justify-center font-extrabold text-sm">
            PL
          </div>
          <span className="text-lg font-extrabold tracking-tight">
            PortLug <span className="text-[#F5B800]">Driver</span>
          </span>
        </div>

        <div className="my-10 space-y-6 max-w-xl">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.08]">
            Register your truck, van, or loader and go live.
          </h1>
          <p className="text-sm sm:text-base text-[#B6BAC2] leading-relaxed">
            Submit your contact numbers, profile photo, vehicle photo, RC /
            TRTC certificate, and driving licence once—securely stored and ready
            for PortLug dispatch.
          </p>

          <div className="rounded-2xl overflow-hidden border border-white/10 bg-black/40 aspect-[16/9]">
            <img
              src="/assets/aistudio/image_bb3d1695.png"
              alt="PortLug heavy open lorry"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#D4D4CE]">
          <div className="flex items-start gap-2.5">
            <UserCheck className="w-4 h-4 text-[#F5B800] shrink-0 mt-0.5" />
            <span>Mobile numbers & verified driver photo</span>
          </div>
          <div className="flex items-start gap-2.5">
            <Truck className="w-4 h-4 text-[#F5B800] shrink-0 mt-0.5" />
            <span>All 10 fleet classes with vehicle photo</span>
          </div>
          <div className="flex items-start gap-2.5">
            <FileText className="w-4 h-4 text-[#F5B800] shrink-0 mt-0.5" />
            <span>RC / TRTC & driving licence document vault</span>
          </div>
        </div>
      </div>

      {/* Right: Sign-in Panel */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white border border-[#E4E4E0] rounded-3xl p-7 sm:p-9 space-y-6">
          <div className="space-y-2">
            <h2 className="text-2xl font-extrabold tracking-tight text-[#111315]">
              Driver partner sign in
            </h2>
            <p className="text-sm text-[#5C6066] leading-relaxed">
              Sign in with Google to start your driver onboarding or manage your
              registered vehicle and live duty status.
            </p>
          </div>

          <div className="space-y-2.5 text-xs text-[#5C6066] bg-[#F7F7F5] border border-[#E4E4E0] rounded-2xl p-4">
            <div className="font-bold text-[#111315]">
              Keep these ready before starting:
            </div>
            <ul className="space-y-1.5 list-disc list-inside">
              <li>Your mobile number & clear profile selfie</li>
              <li>Vehicle plate number, details & vehicle photo</li>
              <li>Vehicle RC / TRTC certificate photo</li>
              <li>Driving Licence number & front/back photos</li>
            </ul>
          </div>

          {(error || externalError) && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]">
              {error || externalError}
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSignIn()}
            className="w-full h-12 rounded-xl bg-[#111315] hover:bg-[#23262B] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-3 transition-colors cursor-pointer"
          >
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#F5B800]" />
                Signing in…
              </>
            ) : (
              <>
                <span className="w-5 h-5 rounded-full bg-white text-[#111315] flex items-center justify-center text-xs font-extrabold">
                  G
                </span>
                Continue with Google
              </>
            )}
          </button>

          <div className="flex items-center gap-2 text-[11px] text-[#5C6066]">
            <ShieldCheck className="w-4 h-4 text-[#166534] shrink-0" />
            <span>
              Your documents are stored securely and only accessible to your
              authenticated driver account.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
