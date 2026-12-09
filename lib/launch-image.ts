/**
 * 代币图压缩。
 *
 * 为什么要有这一步：上传口子的上限如果按「2MB 原图」放开，用户手机直出的
 * 4000×4000 照片也能塞进来，落地到 Blob 后每个访问者都要下这几 MB —— 存储费
 * 不是大头，出网流量和首屏时间才是。统一压到 512×512、≤100KB，是让「上传字节」
 * 「解码像素」「页面流量」三件事同时可控。
 *
 * 只在浏览器侧做，不引服务端图像库（Vercel 冷启动 + 体积都省了）；
 * 服务端仍会独立校验字节数与像素上限，前端压缩不是唯一防线。
 */
export const IMAGE_MAX_BYTES = 100 * 1024;
export const IMAGE_MAX_EDGE = 512;

export class ImageTooLargeError extends Error {}

export async function compressTokenImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) throw new Error('IMAGE_TYPE');
  // 只收静态图：动图会让 canvas 丢掉除首帧外的内容，且体积/解码都不受控，直接拒。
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
  // 逐档降质，直到进 100KB；不支持 WebP 的浏览器 toBlob 会退回 PNG，同样按字节收敛。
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
