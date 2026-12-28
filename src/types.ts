export type VehicleId =
  | 'cargo-bike'
  | 'three-wheeler'
  | 'cargo-van'
  | 'mini-truck'
  | 'pickup-8ft'
  | 'box-truck'
  | 'open-lorry-17ft'
  | 'container-lorry-20ft'
  | 'flatbed-lorry-24ft'
  | 'multi-axle-lorry';

export type VehicleCategory = 'all' | 'express' | 'medium' | 'lorry';

export type FuelType = 'diesel' | 'petrol' | 'cng' | 'electric';

export type DlClass = 'MCWG' | 'LMV' | 'HMV' | 'TRANS';

export type VerificationStatus = 'draft' | 'pending_verification' | 'verified';

export type DriverTab = 'home' | 'vehicle' | 'documents' | 'profile';

export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  shortName: string;
  category: Exclude<VehicleCategory, 'all'>;
  image: string;
  maxWeightKg: number;
  dimensionsFt: string;
  volumeLabel: string;
  baseFare: number;
  perKmRate: number;
  includedKm: number;
  helperFeePerPerson: number;
  etaMinBase: number;
  bestFor: string;
  examples: string[];
  accentTag: string;
}

export interface DriverLiveLocation {
  lat: number;
  lng: number;
  heading: number | null;
  speedKmh: number | null;
  updatedAt: string;
}

export interface DriverProfile {
  uid: string;
  driverCode: string;
  fullName: string;
  phone: string;
  altPhone: string;
  email: string;
  city: string;
  address: string;
  driverPhotoDataUrl: string;

  vehicleType: VehicleId;
  vehicleNumber: string;
  vehicleMakeModel: string;
  vehicleYear: number | null;
  vehicleCapacityKg: number;
  vehicleDimensions: string;
  vehicleFuelType: FuelType;
  vehiclePhotoDataUrl: string;

  rcNumber: string;
  rcOwnerName: string;
  rcExpiryDate: string;
  insurancePolicyNumber: string;
  insuranceExpiryDate: string;
  rcPhotoDataUrl: string;

  dlNumber: string;
  dlClass: DlClass;
  dlIssueState: string;
  dlExpiryDate: string;
  dlFrontPhotoDataUrl: string;
  dlBackPhotoDataUrl: string;

  onboardingCompleted: boolean;
  verificationStatus: VerificationStatus;
  isOnline: boolean;
  liveLocation: DriverLiveLocation | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DriverRegistrationPayload {
  fullName: string;
  phone: string;
  altPhone: string;
  city: string;
  address: string;
  driverPhotoDataUrl: string;

  vehicleType: VehicleId;
  vehicleNumber: string;
  vehicleMakeModel: string;
  vehicleYear: number | null;
  vehicleCapacityKg: number;
  vehicleDimensions: string;
  vehicleFuelType: FuelType;
  vehiclePhotoDataUrl: string;

  rcNumber: string;
  rcOwnerName: string;
  rcExpiryDate: string;
  insurancePolicyNumber: string;
  insuranceExpiryDate: string;
  rcPhotoDataUrl: string;

  dlNumber: string;
  dlClass: DlClass;
  dlIssueState: string;
  dlExpiryDate: string;
  dlFrontPhotoDataUrl: string;
  dlBackPhotoDataUrl: string;
}
