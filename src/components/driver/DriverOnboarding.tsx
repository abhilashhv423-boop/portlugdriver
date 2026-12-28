import {useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  Loader2,
  LogOut,
  Truck,
  User,
} from 'lucide-react';
import {VEHICLES, getVehicleById} from '../../data/vehicles';
import type {
  DlClass,
  DriverProfile,
  DriverRegistrationPayload,
  FuelType,
  VehicleId,
} from '../../types';
import {VehicleImage} from '../VehicleImage';
import {PhotoUploadField} from './PhotoUploadField';

interface DriverOnboardingProps {
  profile: DriverProfile;
  onSubmit: (payload: DriverRegistrationPayload) => Promise<void>;
  onSignOut: () => void;
}

const STEPS = [
  {id: 1, title: 'Driver Info', Icon: User},
  {id: 2, title: 'Vehicle', Icon: Truck},
  {id: 3, title: 'RC & Licence', Icon: FileText},
  {id: 4, title: 'Review', Icon: CheckCircle2},
] as const;

const FUEL_OPTIONS: Array<{id: FuelType; label: string}> = [
  {id: 'diesel', label: 'Diesel'},
  {id: 'petrol', label: 'Petrol'},
  {id: 'cng', label: 'CNG'},
  {id: 'electric', label: 'Electric'},
];

const DL_CLASSES: DlClass[] = ['MCWG', 'LMV', 'HMV', 'TRANS'];

export function DriverOnboarding({
  profile,
  onSubmit,
  onSignOut,
}: DriverOnboardingProps) {
  const [step, setStep] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const [form, setForm] = useState<DriverRegistrationPayload>({
    fullName: profile.fullName || '',
    phone: profile.phone || '',
    altPhone: profile.altPhone || '',
    city: profile.city || '',
    address: profile.address || '',
    driverPhotoDataUrl: profile.driverPhotoDataUrl || '',

    vehicleType: profile.vehicleType || 'three-wheeler',
    vehicleNumber: profile.vehicleNumber || '',
    vehicleMakeModel: profile.vehicleMakeModel || '',
    vehicleYear: profile.vehicleYear ?? new Date().getFullYear(),
    vehicleCapacityKg: profile.vehicleCapacityKg || 500,
    vehicleDimensions:
      profile.vehicleDimensions ||
      getVehicleById(profile.vehicleType || 'three-wheeler').dimensionsFt,
    vehicleFuelType: profile.vehicleFuelType || 'diesel',
    vehiclePhotoDataUrl: profile.vehiclePhotoDataUrl || '',

    rcNumber: profile.rcNumber || '',
    rcOwnerName: profile.rcOwnerName || profile.fullName || '',
    rcExpiryDate: profile.rcExpiryDate || '',
    insurancePolicyNumber: profile.insurancePolicyNumber || '',
    insuranceExpiryDate: profile.insuranceExpiryDate || '',
    rcPhotoDataUrl: profile.rcPhotoDataUrl || '',

    dlNumber: profile.dlNumber || '',
    dlClass: profile.dlClass || 'LMV',
    dlIssueState: profile.dlIssueState || '',
    dlExpiryDate: profile.dlExpiryDate || '',
    dlFrontPhotoDataUrl: profile.dlFrontPhotoDataUrl || '',
    dlBackPhotoDataUrl: profile.dlBackPhotoDataUrl || '',
  });

  const update = <K extends keyof DriverRegistrationPayload>(
    key: K,
    value: DriverRegistrationPayload[K]
  ) => {
    setForm((prev) => ({...prev, [key]: value}));
  };

  const handleSelectVehicle = (vehicleId: VehicleId) => {
    const spec = getVehicleById(vehicleId);
    setForm((prev) => ({
      ...prev,
      vehicleType: vehicleId,
      vehicleCapacityKg: spec.maxWeightKg,
      vehicleDimensions: spec.dimensionsFt,
    }));
  };

  const validateStep = (targetStep: number): string | null => {
    if (targetStep === 1) {
      if (form.fullName.trim().length < 2) return 'Enter your full legal name.';
      if (!/^[0-9+\-\s()]{8,20}$/.test(form.phone.trim()))
        return 'Enter a valid primary mobile number.';
      if (
        form.altPhone.trim() &&
        !/^[0-9+\-\s()]{6,20}$/.test(form.altPhone.trim())
      ) {
        return 'Enter a valid alternate phone number or leave blank.';
      }
      if (!form.city.trim()) return 'Enter your city or operating hub.';
      if (!form.driverPhotoDataUrl)
        return 'Upload your clear driver profile photo.';
    }
    if (targetStep === 2) {
      if (form.vehicleNumber.trim().length < 4)
        return 'Enter your vehicle registration plate number.';
      if (!form.vehicleMakeModel.trim())
        return 'Enter your vehicle make and model.';
      if (
        !Number.isFinite(form.vehicleCapacityKg) ||
        form.vehicleCapacityKg < 10
      ) {
        return 'Enter a valid load capacity in kg.';
      }
      if (!form.vehiclePhotoDataUrl)
        return 'Upload a clear photo of your vehicle.';
    }
    if (targetStep === 3) {
      if (form.rcNumber.trim().length < 4)
        return 'Enter your Vehicle RC / TRTC registration number.';
      if (!form.rcPhotoDataUrl)
        return 'Upload a clear photo of your Vehicle RC / TRTC.';
      if (form.dlNumber.trim().length < 5)
        return 'Enter your Driving Licence number.';
      if (!form.dlExpiryDate)
        return 'Select your Driving Licence expiry date.';
      if (!form.dlFrontPhotoDataUrl)
        return 'Upload the front photo of your Driving Licence.';
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setStep((s) => Math.min(4, s + 1));
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleFinalSubmit = async () => {
    for (const s of [1, 2, 3]) {
      const err = validateStep(s);
      if (err) {
        setStep(s);
        setError(err);
        return;
      }
    }
    if (!confirmed) {
      setError('Confirm that all entered details and document photos are valid.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(form);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not save your driver registration.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const selectedVehicle = getVehicleById(form.vehicleType);

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111315] flex flex-col">
      {/* Top Bar */}
      <header className="h-14 bg-white border-b border-[#E4E4E0] px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#F5B800] text-[#111315] flex items-center justify-center font-extrabold text-xs">
            PL
          </div>
          <div className="leading-tight">
            <div className="text-sm font-extrabold">
              PortLug <span className="text-[#B45309]">Driver</span>
            </div>
            <div className="text-[11px] font-mono text-[#5C6066]">
              ID {profile.driverCode}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="text-xs font-semibold text-[#5C6066] hover:text-[#111315] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {/* Progress Stepper */}
        <div className="bg-white border border-[#E4E4E0] rounded-2xl p-4">
          <div className="grid grid-cols-4 gap-2">
            {STEPS.map((item) => {
              const done = step > item.id;
              const active = step === item.id;
              const Icon = item.Icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id < step) {
                      setError(null);
                      setStep(item.id);
                    }
                  }}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 px-2 py-2 rounded-xl text-xs font-bold transition-colors ${
                    active
                      ? 'bg-[#111315] text-[#F5B800]'
                      : done
                      ? 'bg-[#DCFCE7] text-[#166534] cursor-pointer'
                      : 'bg-[#F7F7F5] text-[#8C9096]'
                  }`}
                >
                  {done ? (
                    <Check className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{item.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Form Body */}
        <div className="bg-white border border-[#E4E4E0] rounded-3xl p-5 sm:p-8 space-y-6">
          {step === 1 && (
            <>
              <div>
                <h1 className="text-xl font-extrabold">
                  Driver contact & photo
                </h1>
                <p className="text-xs text-[#5C6066] mt-1">
                  Enter your active phone numbers, city, and upload a clear
                  front-facing selfie.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">
                    Full legal name <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.fullName}
                    onChange={(e) => update('fullName', e.target.value)}
                    placeholder="As printed on Driving Licence"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E4E4E0] text-sm focus:outline-none focus:border-[#111315]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Primary mobile number{' '}
                    <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => update('phone', e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E4E4E0] text-sm font-mono focus:outline-none focus:border-[#111315]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Alternate / emergency number
                  </label>
                  <input
                    type="tel"
                    value={form.altPhone}
                    onChange={(e) => update('altPhone', e.target.value)}
                    placeholder="+91 98765 00000"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E4E4E0] text-sm font-mono focus:outline-none focus:border-[#111315]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Operating city / hub{' '}
                    <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => update('city', e.target.value)}
                    placeholder="e.g. Bengaluru"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E4E4E0] text-sm focus:outline-none focus:border-[#111315]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Google account email
                  </label>
                  <input
                    type="email"
                    disabled
                    value={profile.email}
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E4E4E0] bg-[#F7F7F5] text-sm text-[#5C6066]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">
                    Residential address
                  </label>
                  <textarea
                    rows={2}
                    value={form.address}
                    onChange={(e) => update('address', e.target.value)}
                    placeholder="Street, area, landmark, PIN code"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E4E4E0] text-sm focus:outline-none focus:border-[#111315] resize-none"
                  />
                </div>
              </div>

              <PhotoUploadField
                label="Driver profile photo"
                hint="Clear front-facing photo in good lighting without sunglasses."
                value={form.driverPhotoDataUrl}
                onChange={(v) => update('driverPhotoDataUrl', v)}
                capture="user"
                aspect="square"
                required
              />
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <h1 className="text-xl font-extrabold">
                  Register your vehicle
                </h1>
                <p className="text-xs text-[#5C6066] mt-1">
                  Pick your vehicle category, enter plate and capacity details,
                  and upload a clear vehicle photo.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold mb-2">
                  Vehicle category <span className="text-[#DC2626]">*</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {VEHICLES.map((v) => {
                    const selected = form.vehicleType === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => handleSelectVehicle(v.id)}
                        className={`text-left p-2 rounded-xl border transition-all cursor-pointer ${
                          selected
                            ? 'border-[#111315] bg-[#F5B800]/15 ring-1 ring-[#111315]'
                            : 'border-[#E4E4E0] hover:border-[#C7C7C0]'
                        }`}
                      >
                        <VehicleImage
                          src={v.image}
                          alt={v.name}
                          className="w-full h-16 rounded-lg bg-[#F2F2EE]"
                        />
                        <div className="mt-2 text-xs font-bold text-[#111315] truncate">
                          {v.shortName}
                        </div>
                        <div className="text-[11px] font-mono text-[#5C6066]">
                          {v.maxWeightKg.toLocaleString('en-IN')} kg
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Registration / plate number{' '}
                    <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.vehicleNumber}
                    onChange={(e) =>
                      update('vehicleNumber', e.target.value.toUpperCase())
                    }
                    placeholder="KA 01 AB 1234"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E4E4E0] text-sm font-mono uppercase focus:outline-none focus:border-[#111315]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Make & model <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.vehicleMakeModel}
                    onChange={(e) => update('vehicleMakeModel', e.target.value)}
                    placeholder="e.g. Tata Ace Gold / Ashok Leyland Dost"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E4E4E0] text-sm focus:outline-none focus:border-[#111315]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Manufacturing year
                  </label>
                  <input
                    type="number"
                    min={1980}
                    max={2030}
                    value={form.vehicleYear ?? ''}
                    onChange={(e) =>
                      update(
                        'vehicleYear',
                        e.target.value ? Number(e.target.value) : null
                      )
                    }
                    placeholder="2023"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E4E4E0] text-sm font-mono focus:outline-none focus:border-[#111315]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Load capacity (kg){' '}
                    <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={60000}
                    value={form.vehicleCapacityKg}
                    onChange={(e) =>
                      update('vehicleCapacityKg', Number(e.target.value) || 0)
                    }
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E4E4E0] text-sm font-mono focus:outline-none focus:border-[#111315]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Deck / box dimensions
                  </label>
                  <input
                    type="text"
                    value={form.vehicleDimensions}
                    onChange={(e) => update('vehicleDimensions', e.target.value)}
                    placeholder="e.g. 17 × 7 × 7 ft"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E4E4E0] text-sm font-mono focus:outline-none focus:border-[#111315]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Fuel type <span className="text-[#DC2626]">*</span>
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {FUEL_OPTIONS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => update('vehicleFuelType', f.id)}
                        className={`h-11 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          form.vehicleFuelType === f.id
                            ? 'bg-[#111315] border-[#111315] text-[#F5B800]'
                            : 'border-[#E4E4E0] text-[#5C6066] hover:text-[#111315]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <PhotoUploadField
                label="Your vehicle photo"
                hint="Take a clear photo showing the full vehicle body and readable number plate."
                value={form.vehiclePhotoDataUrl}
                onChange={(v) => update('vehiclePhotoDataUrl', v)}
                required
              />
            </>
          )}

          {step === 3 && (
            <>
              <div>
                <h1 className="text-xl font-extrabold">
                  RC / TRTC & Driving Licence
                </h1>
                <p className="text-xs text-[#5C6066] mt-1">
                  Enter your Vehicle Registration Certificate (RC / TRTC),
                  insurance info, and Driving Licence details with clear photos.
                </p>
              </div>

              {/* RC / TRTC Section */}
              <div className="p-4 sm:p-5 rounded-2xl bg-[#F7F7F5] border border-[#E4E4E0] space-y-4">
                <div className="text-sm font-extrabold text-[#111315]">
                  1. Vehicle RC / TRTC Certificate
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      RC / TRTC number <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.rcNumber}
                      onChange={(e) =>
                        update('rcNumber', e.target.value.toUpperCase())
                      }
                      placeholder="RC / TRTC registration number"
                      className="w-full h-10 px-3 rounded-xl bg-white border border-[#E4E4E0] text-sm font-mono uppercase focus:outline-none focus:border-[#111315]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Registered owner name
                    </label>
                    <input
                      type="text"
                      value={form.rcOwnerName}
                      onChange={(e) => update('rcOwnerName', e.target.value)}
                      placeholder="Owner name on RC"
                      className="w-full h-10 px-3 rounded-xl bg-white border border-[#E4E4E0] text-sm focus:outline-none focus:border-[#111315]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      RC / Fitness valid till
                    </label>
                    <input
                      type="date"
                      value={form.rcExpiryDate}
                      onChange={(e) => update('rcExpiryDate', e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-white border border-[#E4E4E0] text-sm font-mono focus:outline-none focus:border-[#111315]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Insurance policy number
                    </label>
                    <input
                      type="text"
                      value={form.insurancePolicyNumber}
                      onChange={(e) =>
                        update(
                          'insurancePolicyNumber',
                          e.target.value.toUpperCase()
                        )
                      }
                      placeholder="Policy number"
                      className="w-full h-10 px-3 rounded-xl bg-white border border-[#E4E4E0] text-sm font-mono uppercase focus:outline-none focus:border-[#111315]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold mb-1">
                      Insurance valid till
                    </label>
                    <input
                      type="date"
                      value={form.insuranceExpiryDate}
                      onChange={(e) =>
                        update('insuranceExpiryDate', e.target.value)
                      }
                      className="w-full h-10 px-3 rounded-xl bg-white border border-[#E4E4E0] text-sm font-mono focus:outline-none focus:border-[#111315]"
                    />
                  </div>
                </div>

                <PhotoUploadField
                  label="RC / TRTC document photo"
                  hint="Ensure registration number, owner name, and vehicle details are clearly readable."
                  value={form.rcPhotoDataUrl}
                  onChange={(v) => update('rcPhotoDataUrl', v)}
                  required
                />
              </div>

              {/* Driving Licence Section */}
              <div className="p-4 sm:p-5 rounded-2xl bg-[#F7F7F5] border border-[#E4E4E0] space-y-4">
                <div className="text-sm font-extrabold text-[#111315]">
                  2. Driving Licence (DL)
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Driving Licence number{' '}
                      <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.dlNumber}
                      onChange={(e) =>
                        update('dlNumber', e.target.value.toUpperCase())
                      }
                      placeholder="e.g. KA0120180012345"
                      className="w-full h-10 px-3 rounded-xl bg-white border border-[#E4E4E0] text-sm font-mono uppercase focus:outline-none focus:border-[#111315]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Licence class <span className="text-[#DC2626]">*</span>
                    </label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {DL_CLASSES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => update('dlClass', c)}
                          className={`h-10 rounded-xl border text-xs font-mono font-bold transition-colors cursor-pointer ${
                            form.dlClass === c
                              ? 'bg-[#111315] border-[#111315] text-[#F5B800]'
                              : 'bg-white border-[#E4E4E0] text-[#5C6066]'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Issuing state / RTO
                    </label>
                    <input
                      type="text"
                      value={form.dlIssueState}
                      onChange={(e) => update('dlIssueState', e.target.value)}
                      placeholder="e.g. Karnataka (KA-01)"
                      className="w-full h-10 px-3 rounded-xl bg-white border border-[#E4E4E0] text-sm focus:outline-none focus:border-[#111315]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Licence expiry date{' '}
                      <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="date"
                      value={form.dlExpiryDate}
                      onChange={(e) => update('dlExpiryDate', e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-white border border-[#E4E4E0] text-sm font-mono focus:outline-none focus:border-[#111315]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <PhotoUploadField
                    label="Driving Licence (Front)"
                    hint="Front side with your photo, name, and DL number."
                    value={form.dlFrontPhotoDataUrl}
                    onChange={(v) => update('dlFrontPhotoDataUrl', v)}
                    required
                  />
                  <PhotoUploadField
                    label="Driving Licence (Back)"
                    hint="Optional back side showing address and vehicle classes."
                    value={form.dlBackPhotoDataUrl}
                    onChange={(v) => update('dlBackPhotoDataUrl', v)}
                  />
                </div>
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <div>
                <h1 className="text-xl font-extrabold">
                  Review & submit registration
                </h1>
                <p className="text-xs text-[#5C6066] mt-1">
                  Double-check your phone numbers, vehicle details, RC / TRTC,
                  and Driving Licence before submitting.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="border border-[#E4E4E0] rounded-2xl p-4 space-y-2.5">
                  <div className="text-xs font-bold text-[#5C6066]">
                    Driver profile
                  </div>
                  <div className="flex items-center gap-3">
                    {form.driverPhotoDataUrl && (
                      <img
                        src={form.driverPhotoDataUrl}
                        alt="Driver"
                        className="w-14 h-14 rounded-xl object-cover border border-[#E4E4E0] shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold truncate">
                        {form.fullName}
                      </div>
                      <div className="text-xs font-mono text-[#5C6066]">
                        {form.phone}
                      </div>
                      <div className="text-xs text-[#5C6066] truncate">
                        {form.city}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border border-[#E4E4E0] rounded-2xl p-4 space-y-2.5">
                  <div className="text-xs font-bold text-[#5C6066]">
                    Registered vehicle
                  </div>
                  <div className="flex items-center gap-3">
                    {form.vehiclePhotoDataUrl && (
                      <img
                        src={form.vehiclePhotoDataUrl}
                        alt="Vehicle"
                        className="w-16 h-14 rounded-xl object-cover border border-[#E4E4E0] shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold truncate">
                        {selectedVehicle.name}
                      </div>
                      <div className="text-xs font-mono font-bold text-[#111315]">
                        {form.vehicleNumber}
                      </div>
                      <div className="text-xs text-[#5C6066] truncate">
                        {form.vehicleMakeModel} · {form.vehicleCapacityKg} kg
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="border border-[#E4E4E0] rounded-2xl p-4 space-y-1.5">
                  <div className="font-extrabold text-[#111315]">
                    RC / TRTC Certificate
                  </div>
                  <div className="font-mono">{form.rcNumber}</div>
                  {form.rcExpiryDate && (
                    <div className="text-[#5C6066]">
                      Valid till: {form.rcExpiryDate}
                    </div>
                  )}
                  {form.rcPhotoDataUrl && (
                    <img
                      src={form.rcPhotoDataUrl}
                      alt="RC Document"
                      className="mt-2 h-28 w-full object-cover rounded-lg border border-[#E4E4E0]"
                    />
                  )}
                </div>

                <div className="border border-[#E4E4E0] rounded-2xl p-4 space-y-1.5">
                  <div className="font-extrabold text-[#111315]">
                    Driving Licence
                  </div>
                  <div className="font-mono">
                    {form.dlNumber} · {form.dlClass}
                  </div>
                  <div className="text-[#5C6066]">
                    Expiry: {form.dlExpiryDate}
                  </div>
                  {form.dlFrontPhotoDataUrl && (
                    <img
                      src={form.dlFrontPhotoDataUrl}
                      alt="DL Front"
                      className="mt-2 h-28 w-full object-cover rounded-lg border border-[#E4E4E0]"
                    />
                  )}
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#F7F7F5] border border-[#E4E4E0] text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-0.5 accent-[#111315]"
                />
                <span className="text-[#111315] leading-relaxed">
                  I confirm that my phone number, vehicle registration, RC /
                  TRTC certificate, driving licence details, and uploaded photos
                  are accurate and belong to me.
                </span>
              </label>
            </>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#991B1B]">
              {error}
            </div>
          )}

          {/* Navigation Footer */}
          <div className="pt-4 border-t border-[#E4E4E0] flex items-center justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setError(null);
                  setStep((s) => Math.max(1, s - 1));
                }}
                className="h-11 px-4 rounded-xl border border-[#E4E4E0] hover:border-[#111315] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            ) : (
              <div />
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={handleNext}
                className="h-11 px-6 rounded-xl bg-[#F5B800] hover:bg-[#E0A800] text-[#111315] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                Continue
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleFinalSubmit()}
                className="h-11 px-6 rounded-xl bg-[#111315] hover:bg-[#23262B] disabled:opacity-60 text-[#F5B800] text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Submitting…
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Submit & go
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
