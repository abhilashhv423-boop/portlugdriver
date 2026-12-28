import {useState} from 'react';
import {ArrowRight} from 'lucide-react';
import {
  EXTRA_STOP_FEE,
  PROTECTION_FEE,
  VEHICLES,
  formatCurrency,
} from '../data/vehicles';
import {VehicleCategory, VehicleId} from '../types';
import {VehicleImage} from './VehicleImage';

interface FleetViewProps {
  onSelectForBooking: (id: VehicleId) => void;
}

const FLEET_FILTERS: Array<{id: VehicleCategory; label: string}> = [
  {id: 'all', label: `All (${VEHICLES.length})`},
  {id: 'express', label: 'Express'},
  {id: 'medium', label: 'Luggage Vans & Pickups'},
  {id: 'lorry', label: 'Trucks & Lorries'},
];

export function FleetView({onSelectForBooking}: FleetViewProps) {
  const [filter, setFilter] = useState<VehicleCategory>('all');

  const visibleVehicles =
    filter === 'all'
      ? VEHICLES
      : VEHICLES.filter((v) => v.category === filter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header & Filters */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#111315] [text-wrap:balance]">
            Right-sized vehicles & heavy lorries
          </h1>
          <p className="mt-3 text-base text-[#5C6066] leading-relaxed">
            Choose from 10 luggage transporters and commercial lorries—from 20 kg
            express bikes and sealed airport vans to 32 ft multi-axle highway
            trailers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAEAE5] rounded-lg self-start md:self-auto">
          {FLEET_FILTERS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-white text-[#111315] shadow-sm'
                  : 'text-[#5C6066] hover:text-[#111315]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Vehicle Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
        {visibleVehicles.map((vehicle) => (
          <div
            key={vehicle.id}
            className="flex flex-col bg-white border border-[#E4E4E0] rounded-2xl overflow-hidden"
          >
            <div className="aspect-[4/3] bg-[#F2F2EE] overflow-hidden">
              <VehicleImage
                src={vehicle.image}
                alt={vehicle.name}
                className="w-full h-full"
              />
            </div>

            <div className="flex flex-col flex-1 p-5">
              <div className="text-xs font-medium text-[#5C6066]">
                {vehicle.accentTag}
              </div>
              <h2 className="mt-1 text-lg font-bold text-[#111315]">
                {vehicle.name}
              </h2>
              <div className="mt-1 text-xs font-mono tabular-nums text-[#5C6066]">
                Up to {vehicle.maxWeightKg.toLocaleString('en-IN')} kg ·{' '}
                {vehicle.dimensionsFt}
              </div>

              <p className="mt-3 text-sm text-[#5C6066] leading-relaxed">
                {vehicle.bestFor}
              </p>

              <ul className="mt-4 space-y-1.5 text-xs text-[#111315] flex-1">
                {vehicle.examples.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span
                      className="w-1 h-1 rounded-full bg-[#111315] shrink-0"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 pt-4 border-t border-[#E4E4E0] flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] text-[#5C6066]">Starts at</div>
                  <div className="text-lg font-extrabold font-mono tabular-nums text-[#111315]">
                    {formatCurrency(vehicle.baseFare)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectForBooking(vehicle.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111315] hover:bg-[#F5B800] hover:text-[#111315] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Book</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Transparent Pricing Comparison Table */}
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#111315]">
            Complete rate card & cargo dimensions
          </h2>
          <p className="text-sm text-[#5C6066] mt-1">
            Extra drop stop: {formatCurrency(EXTRA_STOP_FEE)} flat · Optional
            transit cover: {formatCurrency(PROTECTION_FEE)} per trip
          </p>
        </div>

        <div className="bg-white border border-[#E4E4E0] rounded-2xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[720px]">
            <thead>
              <tr className="border-b border-[#E4E4E0] text-xs font-semibold text-[#5C6066] bg-[#F7F7F5]">
                <th className="py-3.5 px-5">Vehicle</th>
                <th className="py-3.5 px-4">Payload</th>
                <th className="py-3.5 px-4">Deck dimensions</th>
                <th className="py-3.5 px-4 text-right">Base fare</th>
                <th className="py-3.5 px-4 text-right">Included km</th>
                <th className="py-3.5 px-4 text-right">Per km after</th>
                <th className="py-3.5 px-5 text-right">Loading helper</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E0] text-sm">
              {VEHICLES.map((vehicle) => (
                <tr
                  key={vehicle.id}
                  className="hover:bg-[#F7F7F5]/60 transition-colors"
                >
                  <td className="py-3.5 px-5 font-semibold text-[#111315]">
                    {vehicle.name}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-[#5C6066]">
                    {vehicle.maxWeightKg.toLocaleString('en-IN')} kg
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-[#5C6066]">
                    {vehicle.dimensionsFt}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#111315]">
                    {formatCurrency(vehicle.baseFare)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#5C6066]">
                    {vehicle.includedKm} km
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#111315]">
                    {formatCurrency(vehicle.perKmRate)}/km
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono tabular-nums text-[#5C6066]">
                    {vehicle.helperFeePerPerson > 0
                      ? `${formatCurrency(vehicle.helperFeePerPerson)} / person`
                      : 'Not required'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
