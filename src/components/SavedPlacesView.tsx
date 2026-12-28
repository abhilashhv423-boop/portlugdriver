import {useState} from 'react';
import {
  Briefcase,
  Home,
  MapPin,
  Plus,
  Trash2,
  Warehouse,
} from 'lucide-react';
import {PlacePoint, SavedAddress} from '../types';
import {PlaceSearchInput} from './PlaceSearchInput';

interface SavedPlacesViewProps {
  savedAddresses: SavedAddress[];
  onAddSavedAddress: (address: SavedAddress) => void;
  onDeleteSavedAddress: (id: string) => void;
  onUseAsPickup: (place: PlacePoint) => void;
  onUseAsDrop: (place: PlacePoint) => void;
  onOpenMapToPick: () => void;
}

const KIND_OPTIONS: Array<{
  id: SavedAddress['kind'];
  label: string;
  Icon: typeof Home;
}> = [
  {id: 'home', label: 'Home', Icon: Home},
  {id: 'work', label: 'Work', Icon: Briefcase},
  {id: 'warehouse', label: 'Warehouse', Icon: Warehouse},
  {id: 'other', label: 'Other', Icon: MapPin},
];

export function SavedPlacesView({
  savedAddresses,
  onAddSavedAddress,
  onDeleteSavedAddress,
  onUseAsPickup,
  onUseAsDrop,
  onOpenMapToPick,
}: SavedPlacesViewProps) {
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<SavedAddress['kind']>('home');
  const [place, setPlace] = useState<PlacePoint | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError('Give this location a short label (e.g., Main Warehouse).');
      return;
    }
    if (!place) {
      setError('Search and select an address from the suggestions.');
      return;
    }

    onAddSavedAddress({
      id: `loc-${Date.now()}`,
      title: title.trim(),
      kind,
      place,
    });
    setTitle('');
    setPlace(null);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-[#111315]">
          Saved locations
        </h1>
        <p className="text-sm text-[#5C6066] mt-1">
          Save frequent pickup and drop-off addresses for one-tap dispatch.
        </p>
      </div>

      {/* Add new location */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-[#E4E4E0] rounded-2xl p-6 space-y-4"
      >
        <h2 className="text-sm font-bold text-[#111315]">Add a location</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="saved-title"
              className="block text-xs font-semibold text-[#5C6066] mb-1"
            >
              Label
            </label>
            <input
              id="saved-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Home, Airport Terminal, Shop Warehouse…"
              className="w-full h-11 px-3.5 rounded-xl border border-[#E4E4E0] text-sm text-[#111315] placeholder:text-[#9CA0A6] focus:outline-none focus:border-[#111315]"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#5C6066] mb-1">
              Type
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {KIND_OPTIONS.map(({id, label, Icon}) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setKind(id)}
                  className={`h-11 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    kind === id
                      ? 'border-[#111315] bg-[#111315] text-white'
                      : 'border-[#E4E4E0] bg-white text-[#5C6066] hover:text-[#111315]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <PlaceSearchInput
          id="saved-address-search"
          label="Address"
          placeholder="Search street, landmark, or area"
          markerKind="pickup"
          value={place}
          onChange={setPlace}
          onRequestMapPick={onOpenMapToPick}
          isPickingOnMap={false}
          savedAddresses={[]}
        />

        {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#F5B800] hover:bg-[#E0A800] text-[#111315] text-xs font-bold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Save location
          </button>
        </div>
      </form>

      {/* Saved list */}
      {savedAddresses.length === 0 ? (
        <div className="bg-white border border-[#E4E4E0] rounded-2xl p-10 text-center">
          <MapPin className="w-9 h-9 text-[#9CA0A6] mx-auto mb-2.5" />
          <h3 className="text-sm font-bold text-[#111315]">
            No saved locations yet
          </h3>
          <p className="text-xs text-[#5C6066] mt-1">
            Add your home, office, or warehouse above to fill pickup and drop
            fields quickly.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {savedAddresses.map((saved) => {
            const Icon =
              KIND_OPTIONS.find((k) => k.id === saved.kind)?.Icon ?? MapPin;
            return (
              <div
                key={saved.id}
                className="bg-white border border-[#E4E4E0] rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#F2F2EE] flex items-center justify-center text-[#111315] shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-[#111315] truncate">
                      {saved.title}
                    </div>
                    <div className="text-xs text-[#5C6066] mt-0.5 line-clamp-2">
                      {saved.place.address}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteSavedAddress(saved.id)}
                    aria-label={`Remove ${saved.title}`}
                    className="p-1.5 text-[#8C9096] hover:text-[#DC2626] rounded-md cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-[#E4E4E0]">
                  <button
                    type="button"
                    onClick={() => onUseAsPickup(saved.place)}
                    className="flex-1 h-9 rounded-lg bg-[#111315] hover:bg-[#23262B] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Set as pickup
                  </button>
                  <button
                    type="button"
                    onClick={() => onUseAsDrop(saved.place)}
                    className="flex-1 h-9 rounded-lg border border-[#E4E4E0] hover:border-[#111315] text-[#111315] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Set as drop
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
