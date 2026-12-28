import {useCallback, useEffect, useRef, useState} from 'react';
import {useMapsLibrary} from '@vis.gl/react-google-maps';
import {
  Crosshair,
  Loader2,
  MapPin,
  X,
} from 'lucide-react';
import {useAutocompleteSuggestions} from '../hooks/useAutocompleteSuggestions';
import {LatLngLiteral, PlacePoint, SavedAddress} from '../types';

interface PlaceSearchInputProps {
  id: string;
  label: string;
  placeholder: string;
  markerKind: 'pickup' | 'stop' | 'drop';
  value: PlacePoint | null;
  onChange: (place: PlacePoint | null) => void;
  onRequestMapPick: () => void;
  isPickingOnMap: boolean;
  savedAddresses: SavedAddress[];
  biasCenter?: LatLngLiteral;
  rightAction?: React.ReactNode;
}

export function PlaceSearchInput({
  id,
  label,
  placeholder,
  markerKind,
  value,
  onChange,
  onRequestMapPick,
  isPickingOnMap,
  savedAddresses,
  biasCenter,
  rightAction,
}: PlaceSearchInputProps) {
  const placesLib = useMapsLibrary('places');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [query, setQuery] = useState(value?.label ?? '');
  const [isOpen, setIsOpen] = useState(false);
  const [isFetchingDetails, setIsFetchingDetails] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  useEffect(() => {
    if (value) {
      setQuery(value.label);
    } else if (!isOpen) {
      setQuery('');
    }
  }, [value, isOpen]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        if (value) {
          setQuery(value.label);
        }
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [value]);

  const {suggestions, isLoading, error, retry, resetSession} =
    useAutocompleteSuggestions(
      query,
      isOpen,
      biasCenter?.lat,
      biasCenter?.lng
    );

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const prediction = suggestion.placePrediction;
      const place = prediction.toPlace();
      setIsFetchingDetails(true);
      setDetailError(null);

      try {
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location', 'id'],
        });
        const loc = place.location;
        if (!loc) {
          setDetailError('No coordinates returned for this place.');
          setIsFetchingDetails(false);
          return;
        }
        const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
        const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
        const selectedLabel =
          place.displayName || prediction.mainText?.text || prediction.text.text;
        const selectedAddress =
          place.formattedAddress || prediction.text.text;

        onChange({
          label: selectedLabel,
          address: selectedAddress,
          location: {lat, lng},
          placeId: place.id ?? prediction.placeId,
        });
        setQuery(selectedLabel);
        setIsOpen(false);
        resetSession();
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        if (
          message.includes('RESOURCE_EXHAUSTED') ||
          message.includes('OVER_QUERY_LIMIT') ||
          message.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setDetailError('Unable to load place details. Please try again.');
        console.error('Place detail fetch failed:', err);
      } finally {
        setIsFetchingDetails(false);
      }
    },
    [placesLib, onChange, resetSession]
  );

  const indicatorClasses =
    markerKind === 'pickup'
      ? 'w-2.5 h-2.5 rounded-full bg-[#111315] ring-4 ring-[#F5B800]/35'
      : markerKind === 'stop'
      ? 'w-2.5 h-2.5 rounded-sm bg-[#2563EB] ring-4 ring-[#2563EB]/20'
      : 'w-2.5 h-2.5 rounded-sm bg-[#DC2626] ring-4 ring-[#DC2626]/20';

  const showSaved =
    isOpen && query.trim().length < 2 && savedAddresses.length > 0;

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center justify-between mb-1">
        <label
          htmlFor={id}
          className="text-xs font-semibold text-[#5C6066]"
        >
          {label}
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRequestMapPick}
            className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isPickingOnMap
                ? 'bg-[#111315] text-white'
                : 'text-[#5C6066] hover:text-[#111315] hover:bg-[#F2F2EE]'
            }`}
          >
            <Crosshair className="w-3 h-3" />
            {isPickingOnMap ? 'Click on map' : 'Set on map'}
          </button>
          {rightAction}
        </div>
      </div>

      <div
        className={`flex items-center gap-3 px-3.5 h-11 rounded-xl border bg-white transition-colors ${
          isPickingOnMap
            ? 'border-[#111315] ring-2 ring-[#F5B800]/50'
            : isOpen
            ? 'border-[#111315]'
            : 'border-[#E4E4E0] hover:border-[#C7C7C0]'
        }`}
      >
        <span className={`${indicatorClasses} shrink-0`} aria-hidden="true" />
        <input
          id={id}
          type="text"
          value={query}
          autoComplete="off"
          placeholder={placeholder}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            const next = e.target.value;
            setQuery(next);
            setIsOpen(true);
            setDetailError(null);
            if (value && next !== value.label) {
              onChange(null);
            }
          }}
          className="flex-1 min-w-0 bg-transparent text-sm font-medium text-[#111315] placeholder:text-[#9CA0A6] focus:outline-none"
        />
        {(isLoading || isFetchingDetails) && (
          <Loader2 className="w-4 h-4 text-[#5C6066] animate-spin shrink-0" />
        )}
        {(query || value) && !isFetchingDetails && (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            onClick={() => {
              setQuery('');
              onChange(null);
              resetSession();
              setDetailError(null);
            }}
            className="p-1 text-[#8C9096] hover:text-[#111315] rounded-md cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {detailError && (
        <p className="mt-1 text-xs text-[#DC2626]">{detailError}</p>
      )}

      {isOpen && (showSaved || suggestions.length > 0 || error) && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 bg-white border border-[#E4E4E0] rounded-xl shadow-lg overflow-hidden max-h-64 overflow-y-auto panel-scroll">
          {error && (
            <div className="px-3.5 py-2.5 text-xs text-[#DC2626] flex items-center justify-between gap-2 border-b border-[#F2F2EE]">
              <span>Unable to fetch address suggestions.</span>
              <button
                type="button"
                onClick={retry}
                className="font-semibold underline text-[#111315] cursor-pointer whitespace-nowrap"
              >
                Retry
              </button>
            </div>
          )}

          {showSaved && (
            <div className="py-1">
              <p className="px-3.5 pt-2 pb-1 text-[11px] font-semibold text-[#8C9096]">
                Saved locations
              </p>
              {savedAddresses.map((saved) => (
                <button
                  key={saved.id}
                  type="button"
                  onClick={() => {
                    onChange(saved.place);
                    setQuery(saved.place.label);
                    setIsOpen(false);
                  }}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-[#F7F7F5] transition-colors flex items-start gap-2.5 cursor-pointer"
                >
                  <MapPin className="w-4 h-4 text-[#5C6066] mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#111315] truncate">
                      {saved.title}
                    </div>
                    <div className="text-xs text-[#5C6066] truncate">
                      {saved.place.address}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {suggestions.length > 0 && (
            <div className="py-1">
              {suggestions.map((suggestion) => {
                const pred = suggestion.placePrediction;
                if (!pred) return null;
                return (
                  <button
                    key={pred.placeId || pred.text.text}
                    type="button"
                    onClick={() => {
                      void handleSelectSuggestion(suggestion);
                    }}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-[#F7F7F5] transition-colors flex items-start gap-2.5 cursor-pointer"
                  >
                    <MapPin className="w-4 h-4 text-[#5C6066] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#111315] truncate">
                        {pred.mainText?.text || pred.text.text}
                      </div>
                      {pred.secondaryText?.text && (
                        <div className="text-xs text-[#5C6066] truncate">
                          {pred.secondaryText.text}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
