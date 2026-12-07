/**
 * Prepares a photo in the browser before upload: fixes rotation, scales to at most 2000px
 * and re-encodes as JPEG. Re-encoding drops all metadata, including GPS location.
 * iPhone HEIC photos decode in Safari; elsewhere they are sent as they are.
 */
export async function preparePhoto(file: File): Promise<{ blob: Blob; width?: number; height?: number; type: string }> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const max = 2000;
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.86));
    if (blob) return { blob, width: w, height: h, type: "image/jpeg" };
  } catch {
    // fall through: unsupported format in this browser
  }
  const type = file.type || (/\.hei[cf]$/i.test(file.name) ? "image/heic" : "application/octet-stream");
  return { blob: file, type };
}
