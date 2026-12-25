export const IMAGE_MAX_BYTES = 100 * 1024;
export const IMAGE_MAX_EDGE = 512;

export class ImageTooLargeError extends Error {}

export async function compressTokenImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) throw new Error('IMAGE_TYPE');
  if (file.type === 'image/gif') throw new Error('IMAGE_TYPE');

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, IMAGE_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('IMAGE_ENCODE');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  const encode = (quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));

  let quality = 0.86;
  let blob = await encode(quality);
  while (blob && blob.size > IMAGE_MAX_BYTES && quality > 0.4) {
    quality -= 0.08;
    blob = await encode(quality);
  }
  if (!blob) throw new Error('IMAGE_ENCODE');
  if (blob.size > IMAGE_MAX_BYTES) throw new ImageTooLargeError('IMAGE_SIZE');

  const ext = blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/png' ? 'png' : 'webp';
  const base = file.name.replace(/\.[^.]+$/, '') || 'token';
  return new File([blob], `${base}.${ext}`, { type: blob.type || 'image/webp' });
}
