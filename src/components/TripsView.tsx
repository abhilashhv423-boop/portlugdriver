import {useMemo, useState} from 'react';
import {RotateCcw, Search, Trash2, Truck} from 'lucide-react';
import {
  LUGGAGE_CATEGORIES,
  formatCurrency,
  formatDuration,
  getVehicleById,
} from '../data/vehicles';
import {TripBooking, TripStatus} from '../types';
import {VehicleImage} from './VehicleImage';

interface TripsViewProps {
  trips: TripBooking[];
  onRebook: (trip: TripBooking) => void;
  onTrackActive: (tripId: string) => void;
  onDeleteTrip: (tripId: string) => void;
  onGoToBook: () => void;
}

type StatusFilter = 'all' | 'active' | 'completed' | 'cancelled';

function isActiveStatus(status: TripStatus): boolean {
  return (
    status === 'matching' ||
    status === 'en_route_pickup' ||
    status === 'arrived_pickup' ||
    status === 'in_transit'
  );
}

function statusText(status: TripStatus): string {
  switch (status) {
    case 'matching':
      return 'Finding driver';
    case 'en_route_pickup':
      return 'En route';
    case 'arrived_pickup':
      return 'At pickup';
    case 'in_transit':
      return 'In transit';
    case 'completed':
      return 'Delivered';
    case 'cancelled':
      return 'Cancelled';
  }
}

export function TripsView({
  trips,
  onRebook,
  onTrackActive,
  onDeleteTrip,
  onGoToBook,
}: TripsViewProps) {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trips.filter((trip) => {
      if (filter === 'active' && !isActiveStatus(trip.status)) return false;
      if (filter === 'completed' && trip.status !== 'completed') return false;
      if (filter === 'cancelled' && trip.status !== 'cancelled') return false;
      if (!q) return true;
      return (
        trip.id.toLowerCase().includes(q) ||
        trip.pickup.label.toLowerCase().includes(q) ||
        trip.drop.label.toLowerCase().includes(q) ||
        getVehicleById(trip.vehicleId).name.toLowerCase().includes(q)
      );
    });
  }, [trips, filter, query]);

  const completedTrips = trips.filter((t) => t.status === 'completed');
  const totalSpend = completedTrips.reduce((sum, t) => sum + t.fare.total, 0);
  const totalKm = completedTrips.reduce((sum, t) => sum + t.distanceKm, 0);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#111315]">
            Your trips & receipts
          </h1>
          <p className="text-sm text-[#5C6066] mt-1">
            Bookings are stored locally in this browser for instant rebooking.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToBook}
          className="px-4 py-2.5 rounded-lg bg-[#F5B800] hover:bg-[#E0A800] text-[#111315] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          New booking
        </button>
      </div>

      {/* Summary metrics strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E4E4E0] rounded-xl p-5">
          <div className="text-xs font-medium text-[#5C6066]">Total bookings</div>
          <div className="mt-1.5 text-2xl font-extrabold font-mono tabular-nums text-[#111315]">
            {trips.length}
          </div>
        </div>
        <div className="bg-white border border-[#E4E4E0] rounded-xl p-5">
          <div className="text-xs font-medium text-[#5C6066]">
            Completed distance
          </div>
          <div className="mt-1.5 text-2xl font-extrabold font-mono tabular-nums text-[#111315]">
            {totalKm.toFixed(1)} km
          </div>
        </div>
        <div className="bg-white border border-[#E4E4E0] rounded-xl p-5">
          <div className="text-xs font-medium text-[#5C6066]">
            Completed spend
          </div>
          <div className="mt-1.5 text-2xl font-extrabold font-mono tabular-nums text-[#111315]">
            {formatCurrency(totalSpend)}
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-[#EAEAE5] rounded-lg self-start">
          {(
            [
              {id: 'all', label: 'All'},
              {id: 'active', label: 'Active'},
              {id: 'completed', label: 'Completed'},
              {id: 'cancelled', label: 'Cancelled'},
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white text-[#111315] shadow-sm'
                  : 'text-[#5C6066] hover:text-[#111315]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#8C9096] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ID, location, or vehicle"
            className="w-full h-10 pl-9 pr-3 rounded-lg bg-white border border-[#E4E4E0] text-sm text-[#111315] placeholder:text-[#9CA0A6] focus:outline-none focus:border-[#111315]"
          />
        </div>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E4E4E0] rounded-2xl p-12 text-center">
          <Truck className="w-10 h-10 text-[#9CA0A6] mx-auto mb-3" />
          <h2 className="text-base font-bold text-[#111315]">
            {trips.length === 0 ? 'No trips booked yet' : 'No matching trips'}
          </h2>
          <p className="text-sm text-[#5C6066] mt-1 max-w-md mx-auto">
            {trips.length === 0
              ? 'Book your first cargo bike, 3-wheeler loader, or mini truck to track it live and save the receipt here.'
              : 'Try adjusting your search query or switching status filters.'}
          </p>
          {trips.length === 0 && (
            <button
              type="button"
              onClick={onGoToBook}
              className="mt-5 px-5 py-2.5 rounded-lg bg-[#111315] text-white text-xs font-bold hover:bg-[#23262B] transition-colors cursor-pointer"
            >
              Book a vehicle
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((trip) => {
            const vehicle = getVehicleById(trip.vehicleId);
            const active = isActiveStatus(trip.status);
            const dateLabel = new Date(trip.createdAt).toLocaleString('en-IN', {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            });
            const luggageLabel =
              LUGGAGE_CATEGORIES.find((c) => c.id === trip.luggageCategory)
                ?.label ?? 'Luggage';

            return (
              <div
                key={trip.id}
                className="bg-white border border-[#E4E4E0] rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center gap-4"
              >
                <VehicleImage
                  src={vehicle.image}
                  alt={vehicle.name}
                  className="w-24 h-18 rounded-lg bg-[#F2F2EE] shrink-0"
                />

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5C6066]">
                    <span className="font-mono tabular-nums font-semibold text-[#111315]">
                      {trip.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{dateLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{vehicle.name}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        trip.status === 'completed'
                          ? 'text-[#166534]'
                          : trip.status === 'cancelled'
                          ? 'text-[#991B1B]'
                          : 'text-[#B45309]'
                      }`}
                    >
                      {statusText(trip.status)}
                    </span>
                  </div>

                  <div className="text-sm font-bold text-[#111315] truncate">
                    {trip.pickup.label}{' '}
                    <span className="text-[#8C9096] font-normal">→</span>{' '}
                    {trip.drop.label}
                  </div>

                  <div className="text-xs text-[#5C6066]">
                    {luggageLabel} ·{' '}
                    <span className="font-mono tabular-nums">
                      {trip.distanceKm.toFixed(1)} km
                    </span>{' '}
                    · {formatDuration(trip.durationMin)}
                    {trip.helperCount > 0
                      ? ` · ${trip.helperCount} helper${
                          trip.helperCount > 1 ? 's' : ''
                        }`
                      : ''}
                  </div>
                </div>

                <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
                  <div className="text-left md:text-right">
                    <div className="text-base font-extrabold font-mono tabular-nums text-[#111315]">
                      {formatCurrency(trip.fare.total)}
                    </div>
                    <div className="text-[11px] text-[#5C6066]">Total fare</div>
                  </div>

                  <div className="flex items-center gap-2">
                    {active ? (
                      <button
                        type="button"
                        onClick={() => onTrackActive(trip.id)}
                        className="px-3.5 py-2 rounded-lg bg-[#F5B800] hover:bg-[#E0A800] text-[#111315] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Track live
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRebook(trip)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E4E4E0] hover:border-[#111315] text-[#111315] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Book again
                      </button>
                    )}

                    {!active && (
                      <button
                        type="button"
                        onClick={() => onDeleteTrip(trip.id)}
                        aria-label={`Delete trip ${trip.id}`}
                        className="p-2 rounded-lg text-[#8C9096] hover:text-[#DC2626] hover:bg-[#FEE2E2]/40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
