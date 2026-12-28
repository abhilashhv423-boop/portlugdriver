import {useRef, useState} from 'react';
import {Camera, CheckCircle2, Loader2, Trash2, Upload} from 'lucide-react';
import {compressImageFile} from '../../lib/imageUtils';

interface PhotoUploadFieldProps {
  label: string;
  hint: string;
  value: string;
  onChange: (dataUrl: string) => void;
  capture?: 'user' | 'environment';
  aspect?: 'square' | 'landscape';
  required?: boolean;
}

export function PhotoUploadField({
  label,
  hint,
  value,
  onChange,
  capture = 'environment',
  aspect = 'landscape',
  required = false,
}: PhotoUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const compressed = await compressImageFile(file);
      onChange(compressed);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to process this photo.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-bold text-[#111315]">
          {label}
          {required && <span className="text-[#DC2626] ml-0.5">*</span>}
        </label>
        {value && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#166534]">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Ready
          </span>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture={capture}
        onChange={(e) => void handleFile(e)}
        className="hidden"
      />

      {value ? (
        <div className="border border-[#E4E4E0] rounded-2xl overflow-hidden bg-[#F7F7F5]">
          <div
            className={`relative w-full overflow-hidden bg-[#ECECE7] ${
              aspect === 'square' ? 'h-48 sm:h-52' : 'h-44'
            }`}
          >
            <img
              src={value}
              alt={label}
              className={`w-full h-full ${
                aspect === 'square' ? 'object-cover' : 'object-cover'
              }`}
            />
          </div>
          <div className="px-3 py-2.5 flex items-center justify-between gap-2 bg-white border-t border-[#E4E4E0]">
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className="text-xs font-semibold text-[#111315] hover:underline inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Camera className="w-3.5 h-3.5" />
              Replace photo
            </button>
            <button
              type="button"
              onClick={() => onChange('')}
              className="text-xs font-semibold text-[#DC2626] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="w-full h-36 rounded-2xl border-2 border-dashed border-[#D4D4CE] hover:border-[#111315] bg-[#F7F7F5] hover:bg-[#F2F2EE] transition-colors flex flex-col items-center justify-center gap-2 p-4 text-center cursor-pointer disabled:opacity-60"
        >
          {busy ? (
            <>
              <Loader2 className="w-6 h-6 animate-spin text-[#111315]" />
              <span className="text-xs font-semibold text-[#5C6066]">
                Compressing photo…
              </span>
            </>
          ) : (
            <>
              <div className="w-10 h-10 rounded-xl bg-white border border-[#E4E4E0] flex items-center justify-center text-[#111315]">
                <Upload className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold text-[#111315]">
                Tap to upload or take photo
              </span>
              <span className="text-[11px] text-[#5C6066] max-w-xs">{hint}</span>
            </>
          )}
        </button>
      )}

      {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}
    </div>
  );
}
