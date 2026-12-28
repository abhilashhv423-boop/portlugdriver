const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export const MAX_IMAGE_DATA_URL_LENGTH = 900_000;

export async function compressImageFile(
  file: File,
  maxDimension = 1024,
  quality = 0.78
): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Please upload a JPG, PNG, or WebP photo.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Photo must be smaller than 12 MB.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read image file.'));
      el.src = bitmapUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processor unavailable.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length > MAX_IMAGE_DATA_URL_LENGTH) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.58);
    }
    if (dataUrl.length > MAX_IMAGE_DATA_URL_LENGTH) {
      const smallCanvas = document.createElement('canvas');
      const smallScale = 0.7;
      smallCanvas.width = Math.max(1, Math.round(width * smallScale));
      smallCanvas.height = Math.max(1, Math.round(height * smallScale));
      const smallCtx = smallCanvas.getContext('2d');
      if (smallCtx) {
        smallCtx.fillStyle = '#FFFFFF';
        smallCtx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
        smallCtx.drawImage(img, 0, 0, smallCanvas.width, smallCanvas.height);
        dataUrl = smallCanvas.toDataURL('image/jpeg', 0.55);
      }
    }
    if (dataUrl.length > MAX_IMAGE_DATA_URL_LENGTH) {
      throw new Error('Photo is still too large after compression. Choose a smaller image.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function getExpiryStatus(dateStr: string): {
  label: string;
  tone: 'ok' | 'warn' | 'expired' | 'missing';
} {
  if (!dateStr) return {label: 'Not set', tone: 'missing'};
  const parsed = Date.parse(dateStr);
  if (Number.isNaN(parsed)) return {label: 'Invalid date', tone: 'missing'};
  const diffDays = Math.ceil((parsed - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return {label: 'Expired', tone: 'expired'};
  if (diffDays <= 30) return {label: `Expiring in ${diffDays}d`, tone: 'warn'};
  return {label: 'Valid', tone: 'ok'};
}
