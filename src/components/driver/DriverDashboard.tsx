import {useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Edit3,
  FileText,
  Home,
  LocateFixed,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Power,
  Radio,
  ShieldCheck,
  Truck,
  User,
  X,
} from 'lucide-react';
import {VEHICLES, getVehicleById} from '../../data/vehicles';
import {getExpiryStatus} from '../../lib/imageUtils';
import type {
  DlClass,
  DriverProfile,
  DriverRegistrationPayload,
  DriverTab,
  FuelType,
  VehicleId,
} from '../../types';
import {VehicleImage} from '../VehicleImage';
import {DriverMapWidget} from './DriverMapWidget';
import {PhotoUploadField} from './PhotoUploadField';

interface DriverDashboardProps {
  profile: DriverProfile;
  mapsAvailable: boolean;
  isBroadcastingGps: boolean;
  gpsError: string | null;
  onToggleDuty: (nextOnline: boolean) => Promise<void>;
  onToggleGps: () => void;
  onPatchProfile: (patch: Partial<DriverRegistrationPayload>) => Promise<void>;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{id: DriverTab; label: string; Icon: typeof Home}> = [
  {id: 'home', label: 'Home', Icon: Home},
  {id: 'vehicle', label: 'Vehicle', Icon: Truck},
  {id: 'documents', label: 'Documents', Icon: FileText},
  {id: 'profile', label: 'Profile', Icon: User},
];

export function DriverDashboard({
  profile,
  mapsAvailable,
  isBroadcastingGps,
  gpsError,
  onToggleDuty,
  onToggleGps,
  onPatchProfile,
  onSignOut,
}: DriverDashboardProps) {
  const [tab, setTab] = useState<DriverTab>('home');
  const [lightbox, setLightbox] = useState<{title: string; src: string} | null>(
    null
  );
  const [busyDuty, setBusyDuty] = useState(false);

  const [editingVehicle, setEditingVehicle] = useState(false);
  const [vehicleDraft, setVehicleDraft] = useState({
    vehicleType: profile.vehicleType,
    vehicleNumber: profile.vehicleNumber,
    vehicleMakeModel: profile.vehicleMakeModel,
    vehicleYear: profile.vehicleYear,
    vehicleCapacityKg: profile.vehicleCapacityKg,
    vehicleDimensions: profile.vehicleDimensions,
    vehicleFuelType: profile.vehicleFuelType,
    vehiclePhotoDataUrl: profile.vehiclePhotoDataUrl,
  });

  const [editingDocs, setEditingDocs] = useState(false);
  const [docsDraft, setDocsDraft] = useState({
    rcNumber: profile.rcNumber,
    rcOwnerName: profile.rcOwnerName,
    rcExpiryDate: profile.rcExpiryDate,
    insurancePolicyNumber: profile.insurancePolicyNumber,
    insuranceExpiryDate: profile.insuranceExpiryDate,
    rcPhotoDataUrl: profile.rcPhotoDataUrl,
    dlNumber: profile.dlNumber,
    dlClass: profile.dlClass,
    dlIssueState: profile.dlIssueState,
    dlExpiryDate: profile.dlExpiryDate,
    dlFrontPhotoDataUrl: profile.dlFrontPhotoDataUrl,
    dlBackPhotoDataUrl: profile.dlBackPhotoDataUrl,
  });

  const [editingProfile, setEditingProfile] = useState(false);
  const [profileDraft, setProfileDraft] = useState({
    fullName: profile.fullName,
    phone: profile.phone,
    altPhone: profile.altPhone,
    city: profile.city,
    address: profile.address,
    driverPhotoDataUrl: profile.driverPhotoDataUrl,
  });

  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const vehicle = getVehicleById(profile.vehicleType);
  const rcExpiry = getExpiryStatus(profile.rcExpiryDate);
  const insExpiry = getExpiryStatus(profile.insuranceExpiryDate);
  const dlExpiry = getExpiryStatus(profile.dlExpiryDate);

  const showSaved = (msg: string) => {
    setSaveError(null);
    setSaveNotice(msg);
    window.setTimeout(() => setSaveNotice(null), 2800);
  };

  const handleDutyToggle = async () => {
    setBusyDuty(true);
    try {
      await onToggleDuty(!profile.isOnline);
    } finally {
      setBusyDuty(false);
    }
  };

  const handleSaveVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      await onPatchProfile(vehicleDraft);
      setEditingVehicle(false);
      showSaved('Vehicle details updated');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDocs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      await onPatchProfile(docsDraft);
      setEditingDocs(false);
      showSaved('RC & Driving Licence updated');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      await onPatchProfile(profileDraft);
      setEditingProfile(false);
      showSaved('Driver profile updated');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const expiryBadgeClass = (tone: 'ok' | 'warn' | 'expired' | 'missing') =>
    tone === 'ok'
      ? 'bg-[#DCFCE7] text-[#166534]'
      : tone === 'warn'
      ? 'bg-[#FEF3C7] text-[#92400E]'
      : tone === 'expired'
      ? 'bg-[#FEE2E2] text-[#991B1B]'
      : 'bg-[#F2F2EE] text-[#5C6066]';

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111315] flex flex-col">
      {/* Top 3-zone header */}
      <header className="h-14 bg-white border-b border-[#E4E4E0] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-[#F5B800] text-[#111315] flex items-center justify-center font-extrabold text-xs">
            PL
          </div>
          <span className="text-sm sm:text-base font-extrabold tracking-tight">
            PortLug <span className="text-[#B45309]">Driver</span>
          </span>
        </div>

        <nav className="flex items-center gap-1 sm:gap-2 overflow-x-auto">
          {NAV_ITEMS.map(({id, label, Icon}) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setSaveError(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#111315] text-[#F5B800]'
                    : 'text-[#5C6066] hover:text-[#111315] hover:bg-[#F2F2EE]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          disabled={busyDuty}
          onClick={() => void handleDutyToggle()}
          className={`hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            profile.isOnline
              ? 'bg-[#166534] text-white'
              : 'bg-[#F2F2EE] text-[#111315] hover:bg-[#E4E4E0]'
          }`}
        >
          <Power className="w-3.5 h-3.5" />
          {profile.isOnline ? 'Online' : 'Offline'}
        </button>
      </header>

      {saveNotice && (
        <div className="bg-[#DCFCE7] border-b border-[#86EFAC] text-[#166534] px-4 py-2 text-xs font-semibold text-center">
          {saveNotice}
        </div>
      )}
      {saveError && (
        <div className="bg-[#FEF2F2] border-b border-[#FECACA] text-[#991B1B] px-4 py-2 text-xs font-semibold text-center">
          {saveError}
        </div>
      )}

      {/* HOME TAB: Duty + Live GPS + Verification Summary */}
      {tab === 'home' && (
        <main className="flex-1 flex flex-col-reverse lg:flex-row lg:h-[calc(100vh-56px)] lg:overflow-hidden">
          <section className="w-full lg:w-[420px] lg:shrink-0 lg:h-full overflow-y-auto p-4 sm:p-5 space-y-4 bg-white border-r border-[#E4E4E0]">
            {/* Driver Identity & Duty Switch */}
            <div className="p-4 rounded-2xl bg-[#111315] text-white space-y-4">
              <div className="flex items-center gap-3.5">
                {profile.driverPhotoDataUrl ? (
                  <img
                    src={profile.driverPhotoDataUrl}
                    alt={profile.fullName}
                    className="w-14 h-14 rounded-xl object-cover border border-white/20 shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                    <User className="w-6 h-6 text-[#F5B800]" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-base font-extrabold truncate">
                    {profile.fullName}
                  </div>
                  <div className="text-xs font-mono text-[#F5B800]">
                    {profile.driverCode} · {profile.vehicleNumber}
                  </div>
                  <div className="text-[11px] text-[#B6BAC2] truncate">
                    {vehicle.name} · {profile.city}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busyDuty}
                  onClick={() => void handleDutyToggle()}
                  className={`h-10 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    profile.isOnline
                      ? 'bg-[#22C55E] text-[#052E16]'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  {profile.isOnline ? 'Go Offline' : 'Go Online'}
                </button>
                <button
                  type="button"
                  onClick={onToggleGps}
                  className={`h-10 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    isBroadcastingGps
                      ? 'bg-[#F5B800] text-[#111315]'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  {isBroadcastingGps ? (
                    <Radio className="w-3.5 h-3.5" />
                  ) : (
                    <LocateFixed className="w-3.5 h-3.5" />
                  )}
                  {isBroadcastingGps ? 'Stop GPS' : 'Share GPS'}
                </button>
              </div>
              {gpsError && (
                <p className="text-[11px] text-[#FCA5A5]">{gpsError}</p>
              )}
            </div>

            {/* Verification Status Banner */}
            <div
              className={`p-4 rounded-2xl border flex items-start gap-3 ${
                profile.verificationStatus === 'verified'
                  ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#166534]'
                  : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
              }`}
            >
              {profile.verificationStatus === 'verified' ? (
                <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
              ) : (
                <Clock className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="text-sm font-extrabold">
                  {profile.verificationStatus === 'verified'
                    ? 'Reviewed — you can go!'
                    : 'Registration submitted — under review'}
                </div>
                <p className="text-xs mt-0.5 leading-relaxed opacity-90">
                  {profile.verificationStatus === 'verified'
                    ? 'Your details, vehicle, RC/TRTC, and driving licence are reviewed. You can go online and start driving now.'
                    : 'All submitted photos and documents are saved securely and queued for fleet approval.'}
                </p>
              </div>
            </div>

            {/* Readiness Checklist */}
            <div className="border border-[#E4E4E0] rounded-2xl divide-y divide-[#E4E4E0]">
              {[
                {
                  label: 'Driver phone & selfie',
                  ok: Boolean(profile.phone && profile.driverPhotoDataUrl),
                  detail: profile.phone || 'Missing',
                  onClick: () => setTab('profile'),
                },
                {
                  label: 'Vehicle & photo',
                  ok: Boolean(
                    profile.vehicleNumber && profile.vehiclePhotoDataUrl
                  ),
                  detail: profile.vehicleNumber || 'Missing',
                  onClick: () => setTab('vehicle'),
                },
                {
                  label: 'RC / TRTC certificate',
                  ok: Boolean(profile.rcNumber && profile.rcPhotoDataUrl),
                  detail: profile.rcNumber || 'Missing',
                  onClick: () => setTab('documents'),
                },
                {
                  label: 'Driving Licence (DL)',
                  ok: Boolean(profile.dlNumber && profile.dlFrontPhotoDataUrl),
                  detail: `${profile.dlNumber} · ${dlExpiry.label}`,
                  onClick: () => setTab('documents'),
                },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onClick}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F7F7F5] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.ok ? (
                      <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#111315]">
                        {item.label}
                      </div>
                      <div className="text-[11px] font-mono text-[#5C6066] truncate">
                        {item.detail}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-[#5C6066] shrink-0">
                    View
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="w-full h-[360px] sm:h-[420px] lg:h-full lg:flex-1 relative bg-[#ECECE7]">
            {mapsAvailable ? (
              <DriverMapWidget
                liveLocation={profile.liveLocation}
                vehicleLabel={profile.vehicleNumber || vehicle.shortName}
                isOnline={profile.isOnline}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-6 text-center text-xs text-[#5C6066]">
                Google Maps key not configured. GPS updates still save to your
                driver account.
              </div>
            )}
          </section>
        </main>
      )}

      {/* VEHICLE TAB */}
      {tab === 'vehicle' && (
        <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-extrabold">My vehicle</h1>
              <p className="text-xs text-[#5C6066] mt-0.5">
                Registered vehicle details and photo linked to your driver ID.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setVehicleDraft({
                  vehicleType: profile.vehicleType,
                  vehicleNumber: profile.vehicleNumber,
                  vehicleMakeModel: profile.vehicleMakeModel,
                  vehicleYear: profile.vehicleYear,
                  vehicleCapacityKg: profile.vehicleCapacityKg,
                  vehicleDimensions: profile.vehicleDimensions,
                  vehicleFuelType: profile.vehicleFuelType,
                  vehiclePhotoDataUrl: profile.vehiclePhotoDataUrl,
                });
                setEditingVehicle((e) => !e);
              }}
              className="px-3.5 py-2 rounded-xl border border-[#E4E4E0] hover:border-[#111315] bg-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {editingVehicle ? 'Cancel' : 'Edit vehicle'}
            </button>
          </div>

          {!editingVehicle ? (
            <div className="bg-white border border-[#E4E4E0] rounded-3xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
              <div className="md:col-span-6 bg-[#ECECE7] min-h-[240px]">
                {profile.vehiclePhotoDataUrl ? (
                  <button
                    type="button"
                    onClick={() =>
                      setLightbox({
                        title: `${vehicle.name} (${profile.vehicleNumber})`,
                        src: profile.vehiclePhotoDataUrl,
                      })
                    }
                    className="w-full h-full block cursor-zoom-in"
                  >
                    <img
                      src={profile.vehiclePhotoDataUrl}
                      alt={profile.vehicleNumber}
                      className="w-full h-full object-cover max-h-[380px]"
                    />
                  </button>
                ) : (
                  <VehicleImage
                    src={vehicle.image}
                    alt={vehicle.name}
                    className="w-full h-full"
                  />
                )}
              </div>

              <div className="md:col-span-6 p-6 space-y-4">
                <div>
                  <div className="text-xs font-semibold text-[#5C6066]">
                    {vehicle.name}
                  </div>
                  <div className="text-2xl font-extrabold font-mono text-[#111315] mt-0.5">
                    {profile.vehicleNumber || '—'}
                  </div>
                  <div className="text-sm text-[#5C6066] mt-0.5">
                    {profile.vehicleMakeModel}
                    {profile.vehicleYear ? ` · ${profile.vehicleYear}` : ''}
                  </div>
                </div>

                <div className="pt-4 border-t border-[#E4E4E0] grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <div className="text-[#5C6066]">Load capacity</div>
                    <div className="text-sm font-mono font-bold mt-0.5">
                      {profile.vehicleCapacityKg.toLocaleString('en-IN')} kg
                    </div>
                  </div>
                  <div>
                    <div className="text-[#5C6066]">Fuel type</div>
                    <div className="text-sm font-bold capitalize mt-0.5">
                      {profile.vehicleFuelType}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-[#5C6066]">Deck / body dimensions</div>
                    <div className="text-sm font-mono font-bold mt-0.5">
                      {profile.vehicleDimensions || vehicle.dimensionsFt}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => void handleSaveVehicle(e)}
              className="bg-white border border-[#E4E4E0] rounded-3xl p-6 space-y-5"
            >
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {VEHICLES.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() =>
                      setVehicleDraft((d) => ({
                        ...d,
                        vehicleType: v.id as VehicleId,
                        vehicleCapacityKg: v.maxWeightKg,
                        vehicleDimensions: v.dimensionsFt,
                      }))
                    }
                    className={`p-2 rounded-xl border text-center text-[11px] font-bold cursor-pointer ${
                      vehicleDraft.vehicleType === v.id
                        ? 'bg-[#111315] border-[#111315] text-[#F5B800]'
                        : 'border-[#E4E4E0] text-[#5C6066]'
                    }`}
                  >
                    {v.shortName}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  value={vehicleDraft.vehicleNumber}
                  onChange={(e) =>
                    setVehicleDraft((d) => ({
                      ...d,
                      vehicleNumber: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="Plate number"
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm font-mono uppercase"
                />
                <input
                  type="text"
                  value={vehicleDraft.vehicleMakeModel}
                  onChange={(e) =>
                    setVehicleDraft((d) => ({
                      ...d,
                      vehicleMakeModel: e.target.value,
                    }))
                  }
                  placeholder="Make & model"
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm"
                />
                <input
                  type="number"
                  value={vehicleDraft.vehicleCapacityKg}
                  onChange={(e) =>
                    setVehicleDraft((d) => ({
                      ...d,
                      vehicleCapacityKg: Number(e.target.value) || 0,
                    }))
                  }
                  placeholder="Capacity (kg)"
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm font-mono"
                />
                <select
                  value={vehicleDraft.vehicleFuelType}
                  onChange={(e) =>
                    setVehicleDraft((d) => ({
                      ...d,
                      vehicleFuelType: e.target.value as FuelType,
                    }))
                  }
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm bg-white"
                >
                  <option value="diesel">Diesel</option>
                  <option value="petrol">Petrol</option>
                  <option value="cng">CNG</option>
                  <option value="electric">Electric</option>
                </select>
                <input
                  type="text"
                  value={vehicleDraft.vehicleDimensions}
                  onChange={(e) =>
                    setVehicleDraft((d) => ({
                      ...d,
                      vehicleDimensions: e.target.value,
                    }))
                  }
                  placeholder="Dimensions"
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm font-mono"
                />
                <input
                  type="number"
                  value={vehicleDraft.vehicleYear ?? ''}
                  onChange={(e) =>
                    setVehicleDraft((d) => ({
                      ...d,
                      vehicleYear: e.target.value ? Number(e.target.value) : null,
                    }))
                  }
                  placeholder="Year"
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm font-mono"
                />
              </div>

              <PhotoUploadField
                label="Vehicle photo"
                hint="Replace your registered vehicle photo."
                value={vehicleDraft.vehiclePhotoDataUrl}
                onChange={(v) =>
                  setVehicleDraft((d) => ({...d, vehiclePhotoDataUrl: v}))
                }
              />

              <button
                type="submit"
                disabled={saving}
                className="px-6 h-11 rounded-xl bg-[#F5B800] hover:bg-[#E0A800] text-[#111315] text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save vehicle changes'}
              </button>
            </form>
          )}
        </main>
      )}

      {/* DOCUMENTS TAB: RC / TRTC & Driving Licence */}
      {tab === 'documents' && (
        <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-extrabold">
                RC / TRTC & Driving Licence
              </h1>
              <p className="text-xs text-[#5C6066] mt-0.5">
                Stored securely in your PortLug Driver account vault.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDocsDraft({
                  rcNumber: profile.rcNumber,
                  rcOwnerName: profile.rcOwnerName,
                  rcExpiryDate: profile.rcExpiryDate,
                  insurancePolicyNumber: profile.insurancePolicyNumber,
                  insuranceExpiryDate: profile.insuranceExpiryDate,
                  rcPhotoDataUrl: profile.rcPhotoDataUrl,
                  dlNumber: profile.dlNumber,
                  dlClass: profile.dlClass,
                  dlIssueState: profile.dlIssueState,
                  dlExpiryDate: profile.dlExpiryDate,
                  dlFrontPhotoDataUrl: profile.dlFrontPhotoDataUrl,
                  dlBackPhotoDataUrl: profile.dlBackPhotoDataUrl,
                });
                setEditingDocs((e) => !e);
              }}
              className="px-3.5 py-2 rounded-xl border border-[#E4E4E0] hover:border-[#111315] bg-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {editingDocs ? 'Cancel' : 'Update documents'}
            </button>
          </div>

          {!editingDocs ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* RC / TRTC Card */}
              <div className="bg-white border border-[#E4E4E0] rounded-3xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#5C6066]">
                      Vehicle RC / TRTC
                    </div>
                    <div className="text-lg font-extrabold font-mono mt-0.5">
                      {profile.rcNumber || '—'}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${expiryBadgeClass(
                      rcExpiry.tone
                    )}`}
                  >
                    {rcExpiry.label}
                  </span>
                </div>

                <div className="text-xs space-y-1.5 text-[#5C6066]">
                  <div>
                    Owner:{' '}
                    <span className="font-semibold text-[#111315]">
                      {profile.rcOwnerName || '—'}
                    </span>
                  </div>
                  <div>
                    RC valid till:{' '}
                    <span className="font-mono font-semibold text-[#111315]">
                      {profile.rcExpiryDate || '—'}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-[#E4E4E0] flex items-center justify-between gap-2">
                    <span>
                      Insurance:{' '}
                      <span className="font-mono font-semibold text-[#111315]">
                        {profile.insurancePolicyNumber || 'Not added'}
                      </span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${expiryBadgeClass(
                        insExpiry.tone
                      )}`}
                    >
                      {insExpiry.label}
                    </span>
                  </div>
                </div>

                {profile.rcPhotoDataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setLightbox({
                        title: `RC / TRTC (${profile.rcNumber})`,
                        src: profile.rcPhotoDataUrl,
                      })
                    }
                    className="w-full h-44 rounded-2xl overflow-hidden border border-[#E4E4E0] cursor-zoom-in"
                  >
                    <img
                      src={profile.rcPhotoDataUrl}
                      alt="RC / TRTC"
                      className="w-full h-full object-cover"
                    />
                  </button>
                )}
              </div>

              {/* Driving Licence Card */}
              <div className="bg-white border border-[#E4E4E0] rounded-3xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#5C6066]">
                      Driving Licence (DL)
                    </div>
                    <div className="text-lg font-extrabold font-mono mt-0.5">
                      {profile.dlNumber || '—'}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${expiryBadgeClass(
                      dlExpiry.tone
                    )}`}
                  >
                    {dlExpiry.label}
                  </span>
                </div>

                <div className="text-xs space-y-1.5 text-[#5C6066]">
                  <div>
                    Class:{' '}
                    <span className="font-mono font-bold text-[#111315]">
                      {profile.dlClass}
                    </span>
                    {profile.dlIssueState ? ` · ${profile.dlIssueState}` : ''}
                  </div>
                  <div>
                    Valid till:{' '}
                    <span className="font-mono font-semibold text-[#111315]">
                      {profile.dlExpiryDate || '—'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {profile.dlFrontPhotoDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setLightbox({
                          title: 'Driving Licence (Front)',
                          src: profile.dlFrontPhotoDataUrl,
                        })
                      }
                      className="h-32 rounded-2xl overflow-hidden border border-[#E4E4E0] cursor-zoom-in"
                    >
                      <img
                        src={profile.dlFrontPhotoDataUrl}
                        alt="DL Front"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  )}
                  {profile.dlBackPhotoDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setLightbox({
                          title: 'Driving Licence (Back)',
                          src: profile.dlBackPhotoDataUrl,
                        })
                      }
                      className="h-32 rounded-2xl overflow-hidden border border-[#E4E4E0] cursor-zoom-in"
                    >
                      <img
                        src={profile.dlBackPhotoDataUrl}
                        alt="DL Back"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => void handleSaveDocs(e)}
              className="bg-white border border-[#E4E4E0] rounded-3xl p-6 space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  value={docsDraft.rcNumber}
                  onChange={(e) =>
                    setDocsDraft((d) => ({
                      ...d,
                      rcNumber: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="RC / TRTC number"
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm font-mono uppercase"
                />
                <input
                  type="text"
                  value={docsDraft.rcOwnerName}
                  onChange={(e) =>
                    setDocsDraft((d) => ({...d, rcOwnerName: e.target.value}))
                  }
                  placeholder="RC owner name"
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm"
                />
                <input
                  type="date"
                  value={docsDraft.rcExpiryDate}
                  onChange={(e) =>
                    setDocsDraft((d) => ({...d, rcExpiryDate: e.target.value}))
                  }
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm font-mono"
                />
                <input
                  type="text"
                  value={docsDraft.insurancePolicyNumber}
                  onChange={(e) =>
                    setDocsDraft((d) => ({
                      ...d,
                      insurancePolicyNumber: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="Insurance policy number"
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm font-mono uppercase"
                />
                <input
                  type="date"
                  value={docsDraft.insuranceExpiryDate}
                  onChange={(e) =>
                    setDocsDraft((d) => ({
                      ...d,
                      insuranceExpiryDate: e.target.value,
                    }))
                  }
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm font-mono"
                />
                <input
                  type="text"
                  value={docsDraft.dlNumber}
                  onChange={(e) =>
                    setDocsDraft((d) => ({
                      ...d,
                      dlNumber: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="Driving Licence number"
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm font-mono uppercase"
                />
                <select
                  value={docsDraft.dlClass}
                  onChange={(e) =>
                    setDocsDraft((d) => ({
                      ...d,
                      dlClass: e.target.value as DlClass,
                    }))
                  }
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm bg-white"
                >
                  <option value="MCWG">MCWG</option>
                  <option value="LMV">LMV</option>
                  <option value="HMV">HMV</option>
                  <option value="TRANS">TRANS</option>
                </select>
                <input
                  type="date"
                  value={docsDraft.dlExpiryDate}
                  onChange={(e) =>
                    setDocsDraft((d) => ({...d, dlExpiryDate: e.target.value}))
                  }
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <PhotoUploadField
                  label="RC / TRTC photo"
                  hint="Replace RC photo."
                  value={docsDraft.rcPhotoDataUrl}
                  onChange={(v) =>
                    setDocsDraft((d) => ({...d, rcPhotoDataUrl: v}))
                  }
                />
                <PhotoUploadField
                  label="DL Front"
                  hint="Replace front photo."
                  value={docsDraft.dlFrontPhotoDataUrl}
                  onChange={(v) =>
                    setDocsDraft((d) => ({...d, dlFrontPhotoDataUrl: v}))
                  }
                />
                <PhotoUploadField
                  label="DL Back"
                  hint="Replace back photo."
                  value={docsDraft.dlBackPhotoDataUrl}
                  onChange={(v) =>
                    setDocsDraft((d) => ({...d, dlBackPhotoDataUrl: v}))
                  }
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="px-6 h-11 rounded-xl bg-[#F5B800] hover:bg-[#E0A800] text-[#111315] text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save document updates'}
              </button>
            </form>
          )}
        </main>
      )}

      {/* PROFILE TAB */}
      {tab === 'profile' && (
        <main className="flex-1 max-w-3xl w-full mx-auto p-4 sm:p-6 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-extrabold">Driver profile</h1>
              <p className="text-xs text-[#5C6066] mt-0.5">
                Partner ID {profile.driverCode}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setProfileDraft({
                  fullName: profile.fullName,
                  phone: profile.phone,
                  altPhone: profile.altPhone,
                  city: profile.city,
                  address: profile.address,
                  driverPhotoDataUrl: profile.driverPhotoDataUrl,
                });
                setEditingProfile((e) => !e);
              }}
              className="px-3.5 py-2 rounded-xl border border-[#E4E4E0] hover:border-[#111315] bg-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {editingProfile ? 'Cancel' : 'Edit profile'}
            </button>
          </div>

          {!editingProfile ? (
            <div className="bg-white border border-[#E4E4E0] rounded-3xl p-6 space-y-5">
              <div className="flex items-center gap-4">
                {profile.driverPhotoDataUrl ? (
                  <button
                    type="button"
                    onClick={() =>
                      setLightbox({
                        title: profile.fullName,
                        src: profile.driverPhotoDataUrl,
                      })
                    }
                    className="cursor-zoom-in shrink-0"
                  >
                    <img
                      src={profile.driverPhotoDataUrl}
                      alt={profile.fullName}
                      className="w-20 h-20 rounded-2xl object-cover border border-[#E4E4E0]"
                    />
                  </button>
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-[#F2F2EE] flex items-center justify-center shrink-0">
                    <User className="w-8 h-8 text-[#5C6066]" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xl font-extrabold truncate">
                    {profile.fullName}
                  </div>
                  <div className="text-xs font-mono font-bold text-[#B45309] mt-0.5">
                    {profile.driverCode}
                  </div>
                  <div className="text-xs text-[#5C6066] mt-0.5">
                    Registered{' '}
                    {new Date(profile.createdAt).toLocaleDateString('en-IN')}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E4E4E0] space-y-3 text-sm">
                <div className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-[#5C6066] shrink-0" />
                  <span className="font-mono font-semibold">
                    {profile.phone || 'Not added'}
                  </span>
                  {profile.altPhone && (
                    <span className="text-xs font-mono text-[#5C6066]">
                      (Alt: {profile.altPhone})
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-[#5C6066] shrink-0" />
                  <span className="truncate">{profile.email}</span>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#5C6066] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">{profile.city || '—'}</div>
                    {profile.address && (
                      <div className="text-xs text-[#5C6066] mt-0.5">
                        {profile.address}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E4E4E0]">
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-4 py-2.5 rounded-xl border border-[#E4E4E0] hover:border-[#111315] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => void handleSaveProfile(e)}
              className="bg-white border border-[#E4E4E0] rounded-3xl p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  value={profileDraft.fullName}
                  onChange={(e) =>
                    setProfileDraft((d) => ({...d, fullName: e.target.value}))
                  }
                  placeholder="Full name"
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm sm:col-span-2"
                />
                <input
                  type="tel"
                  value={profileDraft.phone}
                  onChange={(e) =>
                    setProfileDraft((d) => ({...d, phone: e.target.value}))
                  }
                  placeholder="Primary phone"
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm font-mono"
                />
                <input
                  type="tel"
                  value={profileDraft.altPhone}
                  onChange={(e) =>
                    setProfileDraft((d) => ({...d, altPhone: e.target.value}))
                  }
                  placeholder="Alternate phone"
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm font-mono"
                />
                <input
                  type="text"
                  value={profileDraft.city}
                  onChange={(e) =>
                    setProfileDraft((d) => ({...d, city: e.target.value}))
                  }
                  placeholder="Operating city"
                  className="h-10 px-3 rounded-xl border border-[#E4E4E0] text-sm sm:col-span-2"
                />
                <textarea
                  rows={2}
                  value={profileDraft.address}
                  onChange={(e) =>
                    setProfileDraft((d) => ({...d, address: e.target.value}))
                  }
                  placeholder="Residential address"
                  className="px-3 py-2 rounded-xl border border-[#E4E4E0] text-sm sm:col-span-2 resize-none"
                />
              </div>

              <PhotoUploadField
                label="Driver photo"
                hint="Replace your profile photo."
                value={profileDraft.driverPhotoDataUrl}
                onChange={(v) =>
                  setProfileDraft((d) => ({...d, driverPhotoDataUrl: v}))
                }
                capture="user"
                aspect="square"
              />

              <button
                type="submit"
                disabled={saving}
                className="px-6 h-11 rounded-xl bg-[#F5B800] hover:bg-[#E0A800] text-[#111315] text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save profile changes'}
              </button>
            </form>
          )}
        </main>
      )}

      {/* Full-size Photo Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="max-w-2xl w-full bg-[#111315] rounded-2xl overflow-hidden border border-white/15"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 flex items-center justify-between text-white border-b border-white/10">
              <span className="text-xs font-bold truncate">{lightbox.title}</span>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="p-1 hover:bg-white/10 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={lightbox.src}
              alt={lightbox.title}
              className="w-full max-h-[75vh] object-contain bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
}
